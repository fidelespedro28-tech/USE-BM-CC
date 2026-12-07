// Supabase Edge Function: submit-inquiry
// Registra consulta de pedido no WhatsApp com validação total no backend:
// recalcula preços/subtotal direto do banco e verifica assinatura HMAC da cotação de frete.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 20;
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

async function verifyQuoteToken(
  token: string,
  secret: string
): Promise<{ id: string; name: string; company: string; price: number; deliveryDays: number; destinationCep: string; itemsKey: string; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const body = atob(parts[0]);
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const hex = parts[1];
    if (hex.length % 2 !== 0) return null;
    const sigBytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < sigBytes.length; i++) {
      sigBytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(body));
    if (!ok) return null;
    const parsed = JSON.parse(body);
    if (!parsed.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const clientIp =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  if (isRateLimited(clientIp)) {
    return new Response(JSON.stringify({ error: 'Muitas solicitações. Aguarde 1 minuto.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': '60' },
    });
  }

  try {
    const body = (await req.json()) as {
      items?: { productId?: unknown; variantId?: unknown; quantity?: unknown }[];
      destinationCep?: unknown;
      selectedQuote?: { quoteToken?: unknown } | null;
      customerNote?: unknown;
    };

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return new Response(JSON.stringify({ error: 'Itens inválidos.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const cleanCep = typeof body.destinationCep === 'string' ? body.destinationCep.replace(/\D/g, '') : '';
    const customerNote = typeof body.customerNote === 'string' ? body.customerNote.trim().slice(0, 400) : '';

    const normalized: { productId: string; variantId: string; quantity: number }[] = [];
    for (const raw of body.items) {
      const productId = typeof raw?.productId === 'string' ? raw.productId.trim() : '';
      const variantId = typeof raw?.variantId === 'string' ? raw.variantId.trim() : '';
      const qty = Math.floor(Number(raw?.quantity));
      if (!UUID_RE.test(productId) || !UUID_RE.test(variantId) || !Number.isFinite(qty) || qty < 1 || qty > 99) {
        return new Response(JSON.stringify({ error: 'Dados de item inválidos.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      normalized.push({ productId, variantId, quantity: qty });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Servidor indisponível.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const productIds = [...new Set(normalized.map((i) => i.productId))];
    const variantIds = [...new Set(normalized.map((i) => i.variantId))];

    const [prodRes, varRes] = await Promise.all([
      supabase.from('products').select('id, name, price, promo_price').in('id', productIds).eq('active', true),
      supabase
        .from('product_variants')
        .select('id, product_id, size, color, sku, stock')
        .in('id', variantIds)
        .eq('active', true),
    ]);

    if (prodRes.error || varRes.error || !prodRes.data || !varRes.data) {
      return new Response(JSON.stringify({ error: 'Falha ao validar itens no banco.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const prodMap = new Map(prodRes.data.map((p) => [p.id, p]));
    const varMap = new Map(varRes.data.map((v) => [v.id, v]));

    let serverSubtotal = 0;
    const serverItems = [];
    for (const item of normalized) {
      const prod = prodMap.get(item.productId);
      const variant = varMap.get(item.variantId);
      if (!prod || !variant || variant.product_id !== prod.id || variant.stock < item.quantity) {
        return new Response(JSON.stringify({ error: 'Produto ou variação indisponível.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const unitPrice = Number(prod.promo_price ?? prod.price);
      serverSubtotal += unitPrice * item.quantity;
      serverItems.push({
        productId: prod.id,
        variantId: variant.id,
        name: prod.name,
        size: variant.size,
        color: variant.color,
        sku: variant.sku,
        unitPrice,
        quantity: item.quantity,
      });
    }

    let verifiedQuote = null;
    const quoteToken =
      body.selectedQuote && typeof body.selectedQuote.quoteToken === 'string'
        ? body.selectedQuote.quoteToken
        : '';

    if (body.selectedQuote) {
      if (!quoteToken) {
        return new Response(JSON.stringify({ error: 'Cotação de frete sem assinatura válida.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const verified = await verifyQuoteToken(quoteToken, serviceRoleKey);
      const itemsKey = normalized.map((i) => `${i.productId}:${i.quantity}`).sort().join(',');
      if (!verified || verified.destinationCep !== cleanCep || verified.itemsKey !== itemsKey) {
        return new Response(JSON.stringify({ error: 'Cotação de frete inválida ou expirada.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      verifiedQuote = {
        id: verified.id,
        name: verified.name,
        company: verified.company,
        price: verified.price,
        deliveryDays: verified.deliveryDays,
      };
    }

    const { data: inserted, error: insErr } = await supabase
      .from('order_inquiries')
      .insert({
        items: serverItems,
        subtotal: Number(serverSubtotal.toFixed(2)),
        destination_cep: cleanCep,
        shipping_quote: verifiedQuote,
        customer_note: customerNote,
        status: 'recebido',
      })
      .select('id, subtotal')
      .single();

    if (insErr || !inserted) {
      return new Response(JSON.stringify({ error: 'Não foi possível registrar a consulta.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, id: inserted.id, subtotal: inserted.subtotal }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Solicitação inválida.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
