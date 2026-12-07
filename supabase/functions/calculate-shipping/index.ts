// Supabase Edge Function: calculate-shipping
// Calcula frete real usando CEP de origem, peso/dimensões reais no banco e token de servidor.
// Nunca retorna valores simulados ou hardcoded.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'X-Content-Type-Options': 'nosniff',
};

interface CartItemInput {
  productId: string;
  quantity: number;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { destinationCep, items } = (await req.json()) as {
      destinationCep?: string;
      items?: CartItemInput[];
    };

    const cleanDest = (destinationCep ?? '').replace(/\D/g, '');
    if (cleanDest.length !== 8) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Informe um CEP de destino válido com 8 dígitos.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Quantidade de itens inválida para cotação de frete.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const shippingToken = Deno.env.get('MELHOR_ENVIO_TOKEN') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Configuração de servidor Supabase indisponível para cotação.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: settings } = await supabase
      .from('store_settings')
      .select('origin_cep, shipping_provider')
      .eq('id', 1)
      .single();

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

    if (!shippingToken) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Credencial da transportadora (MELHOR_ENVIO_TOKEN) não configurada no servidor.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productIds = [...new Set(items.map((i) => i.productId))];
    const { data: products, error: prodError } = await supabase
      .from('products')
      .select('id, name, price, promo_price, weight_grams, width_cm, height_cm, length_cm')
      .in('id', productIds)
      .eq('active', true);

    if (prodError || !products) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Não foi possível validar os produtos para cotação.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const payloadProducts = [];

    for (const item of items) {
      const prod = productMap.get(item.productId);
      if (!prod) continue;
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
        quantity: Math.min(99, Math.max(1, Math.floor(Number(item.quantity) || 1))),
      });
    }

    if (payloadProducts.length === 0) {
      return new Response(
        JSON.stringify({ available: false, reason: 'Nenhum produto ativo válido encontrado no pedido.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiResponse = await fetch('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shippingToken}`,
        'User-Agent': 'USE BM Catalogo (use_bm.__)',
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: { postal_code: originCep },
        to: { postal_code: cleanDest },
        products: payloadProducts,
      }),
    });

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
    const quotes = Array.isArray(rawQuotes)
      ? rawQuotes
          .filter((q) => !q.error && q.price)
          .map((q) => ({
            id: String(q.id),
            name: String(q.name),
            company: String(q.company?.name ?? ''),
            price: Number(q.price),
            deliveryDays: Number(q.delivery_time ?? 0),
          }))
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
