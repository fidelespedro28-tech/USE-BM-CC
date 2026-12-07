// Supabase Edge Function: calculate-shipping
// Fonte da verdade do frete no backend: valida CEP, produtos/variantes/estoque reais no banco e consulta Melhor Envio.
// Retorna cotação assinada por HMAC-SHA256 para impedir adulteração de valor no cliente.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 30;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getCorsHeaders(origin: string | null) {
  const isAllowed =
    !origin ||
    origin === 'https://usebm-catalogo.pages.dev' ||
    /^https:\/\/[a-z0-9-]+\.usebm-catalogo\.pages\.dev$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

  return {
    'Access-Control-Allow-Origin': isAllowed && origin ? origin : 'https://usebm-catalogo.pages.dev',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  };
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQ_PER_WINDOW;
}

async function signQuotePayload(payload: Record<string, unknown>, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const body = JSON.stringify(payload);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${btoa(body)}.${hex}`;
}

interface CartItemInput {
  productId?: unknown;
  variantId?: unknown;
  quantity?: unknown;
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ available: false, reason: 'Método não permitido.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const clientIp =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';

  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ available: false, reason: 'Muitas consultas em sequência. Aguarde 1 minuto.' }),
      {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': '60' },
      }
    );
  }

  try {
    const body = (await req.json()) as {
      destinationCep?: unknown;
      items?: CartItemInput[];
    };

    const cleanDest = typeof body.destinationCep === 'string' ? body.destinationCep.replace(/\D/g, '') : '';
    if (cleanDest.length !== 8) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Informe um CEP de destino válido com 8 dígitos.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Quantidade de itens inválida para cotação de frete.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedItems: { productId: string; variantId?: string; quantity: number }[] = [];
    for (const raw of body.items) {
      const productId = typeof raw?.productId === 'string' ? raw.productId.trim() : '';
      const variantId = typeof raw?.variantId === 'string' && raw.variantId.trim() ? raw.variantId.trim() : undefined;
      const qty = Math.floor(Number(raw?.quantity));
      if (!UUID_RE.test(productId) || (variantId && !UUID_RE.test(variantId)) || !Number.isFinite(qty) || qty < 1 || qty > 99) {
        return new Response(
          JSON.stringify({ available: false, reason: 'Identificador ou quantidade de item inválido.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      normalizedItems.push({ productId, variantId, quantity: qty });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const staticToken = Deno.env.get('MELHOR_ENVIO_TOKEN') ?? '';
    const clientId = Deno.env.get('MELHOR_ENVIO_CLIENT_ID') ?? '';
    const clientSecret = Deno.env.get('MELHOR_ENVIO_CLIENT_SECRET') ?? '';
    const redirectUri =
      Deno.env.get('MELHOR_ENVIO_REDIRECT_URI') ||
      'https://sivonbexijypbfnvjvfy.supabase.co/functions/v1/melhor-envio-oauth';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Configuração de servidor Supabase indisponível para cotação.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [{ data: settings }, { data: oauthRow }] = await Promise.all([
      supabase.from('store_settings').select('origin_cep, shipping_provider').eq('id', 1).single(),
      supabase
        .from('shipping_oauth_tokens')
        .select('access_token, refresh_token, expires_at')
        .eq('provider', 'melhor_envio')
        .maybeSingle(),
    ]);

    const originCep = (settings?.origin_cep ?? '').replace(/\D/g, '');
    if (originCep.length !== 8) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'CEP de origem da loja ainda não configurado no painel administrativo.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const refreshOAuthToken = async (currentRefreshToken: string): Promise<string | null> => {
      if (!clientId || !clientSecret || !currentRefreshToken) return null;
      const resp = await fetch('https://melhorenvio.com.br/oauth/token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'USE BM Catalogo (use_bm.__)',
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          grant_type: 'refresh_token',
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: currentRefreshToken,
          redirect_uri: redirectUri,
        }),
      });
      if (!resp.ok) return null;
      const refreshed = (await resp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!refreshed.access_token) return null;
      await supabase.from('shipping_oauth_tokens').upsert({
        provider: 'melhor_envio',
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token || currentRefreshToken,
        expires_at: new Date(Date.now() + Number(refreshed.expires_in ?? 2592000) * 1000).toISOString(),
      });
      return refreshed.access_token;
    };

    let shippingToken = staticToken;
    if (oauthRow?.access_token) {
      const expiresMs = new Date(oauthRow.expires_at).getTime();
      if (Number.isFinite(expiresMs) && expiresMs - Date.now() < 5 * 60_000 && oauthRow.refresh_token) {
        shippingToken = (await refreshOAuthToken(oauthRow.refresh_token)) ?? oauthRow.access_token;
      } else {
        shippingToken = oauthRow.access_token;
      }
    }

    if (!shippingToken) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Credencial da transportadora (OAuth Melhor Envio ou MELHOR_ENVIO_TOKEN) não configurada no servidor.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productIds = [...new Set(normalizedItems.map((i) => i.productId))];
    const variantIds = [...new Set(normalizedItems.map((i) => i.variantId).filter(Boolean) as string[])];

    const [prodRes, varRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, name, price, promo_price, weight_grams, width_cm, height_cm, length_cm')
        .in('id', productIds)
        .eq('active', true),
      variantIds.length > 0
        ? supabase
            .from('product_variants')
            .select('id, product_id, stock, active')
            .in('id', variantIds)
            .eq('active', true)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (prodRes.error || !prodRes.data || varRes.error) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Não foi possível validar os produtos no banco.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productMap = new Map(prodRes.data.map((p) => [p.id, p]));
    const variantMap = new Map((varRes.data ?? []).map((v) => [v.id, v]));
    const payloadProducts = [];

    for (const item of normalizedItems) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        return new Response(
          JSON.stringify({ available: false, reason: 'Um ou mais produtos não estão disponíveis no catálogo.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (item.variantId) {
        const variant = variantMap.get(item.variantId);
        if (!variant || variant.product_id !== prod.id || variant.stock < item.quantity) {
          return new Response(
            JSON.stringify({
              available: false,
              reason: `A variação selecionada de "${prod.name}" está indisponível ou sem estoque suficiente.`,
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      if (!prod.weight_grams || !prod.width_cm || !prod.height_cm || !prod.length_cm) {
        return new Response(
          JSON.stringify({
            available: false,
            reason: `O produto "${prod.name}" está sem peso ou dimensões cadastradas para cotação.`,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      payloadProducts.push({
        id: prod.id,
        width: Number(prod.width_cm),
        height: Number(prod.height_cm),
        length: Number(prod.length_cm),
        weight: Number(prod.weight_grams) / 1000,
        insurance_value: Number(prod.promo_price ?? prod.price),
        quantity: item.quantity,
      });
    }

    const callCalculateApi = (token: string) =>
      fetch('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'USE BM Catalogo (use_bm.__)',
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          from: { postal_code: originCep },
          to: { postal_code: cleanDest },
          products: payloadProducts,
        }),
      });

    let apiResponse = await callCalculateApi(shippingToken);
    if (apiResponse.status === 401 && oauthRow?.refresh_token) {
      const nextToken = await refreshOAuthToken(oauthRow.refresh_token);
      if (nextToken) {
        apiResponse = await callCalculateApi(nextToken);
      }
    }

    if (!apiResponse.ok) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'A transportadora não respondeu à cotação neste momento. Consulte o frete no WhatsApp.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const rawQuotes = await apiResponse.json();
    const exp = Date.now() + 15 * 60_000;
    const itemsKey = normalizedItems.map((i) => `${i.productId}:${i.quantity}`).sort().join(',');

    const quotes = Array.isArray(rawQuotes)
      ? await Promise.all(
          rawQuotes
            .filter((q) => !q.error && q.price)
            .map(async (q) => {
              const quoteData = {
                id: String(q.id),
                name: String(q.name),
                company: String(q.company?.name ?? ''),
                price: Number(q.price),
                deliveryDays: Number(q.delivery_time ?? 0),
              };
              const quoteToken = await signQuotePayload(
                { ...quoteData, destinationCep: cleanDest, itemsKey, exp },
                serviceRoleKey
              );
              return { ...quoteData, quoteToken };
            })
        )
      : [];

    if (quotes.length === 0) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Nenhuma modalidade disponível para este CEP. Consulte o frete diretamente no WhatsApp.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ available: true, quotes }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(
      JSON.stringify({ available: false, reason: 'Erro ao consultar frete. Você pode confirmar pelo WhatsApp.' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
