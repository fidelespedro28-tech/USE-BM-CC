// Supabase Edge Function: melhor-envio-oauth
// Gerencia o fluxo OAuth 2.0 oficial do Melhor Envio com permissão mínima (shipping-calculate),
// verificação de state por HMAC-SHA256 e persistência estritamente server-side em shipping_oauth_tokens.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CALLBACK_URL = 'https://sivonbexijypbfnvjvfy.supabase.co/functions/v1/melhor-envio-oauth';

async function signState(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${btoa(payload)}.${hex}`;
}

async function verifyState(state: string, secret: string): Promise<boolean> {
  const parts = state.split('.');
  if (parts.length !== 2) return false;
  try {
    const payload = atob(parts[0]);
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const hex = parts[1];
    if (hex.length % 2 !== 0) return false;
    const sigBytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < sigBytes.length; i++) sigBytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payload));
    if (!valid) return false;
    const parsed = JSON.parse(payload);
    return Boolean(parsed.exp && Date.now() <= Number(parsed.exp));
  } catch {
    return false;
  }
}

function htmlPage(title: string, message: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;background:#09090b;color:#f5f5f5;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px"><div style="max-width:460px;border:1px solid #27272a;border-radius:16px;padding:24px;background:#111115"><h1 style="margin:0 0 10px;font-size:1.2rem">${title}</h1><p style="margin:0;color:#a1a1aa;line-height:1.5">${message}</p></div></body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      },
    }
  );
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const action = url.searchParams.get('action');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const clientId = Deno.env.get('MELHOR_ENVIO_CLIENT_ID') ?? '';
  const clientSecret = Deno.env.get('MELHOR_ENVIO_CLIENT_SECRET') ?? '';
  const redirectUri = Deno.env.get('MELHOR_ENVIO_REDIRECT_URI') || CALLBACK_URL;

  if (!supabaseUrl || !serviceRoleKey || !clientId || !clientSecret) {
    return htmlPage(
      'Configuração pendente',
      'Cadastre MELHOR_ENVIO_CLIENT_ID e MELHOR_ENVIO_CLIENT_SECRET nos Secrets do Supabase antes de iniciar a autorização.',
      503
    );
  }

  if (action === 'authorize') {
    const signedState = await signState(JSON.stringify({ exp: Date.now() + 10 * 60_000 }), serviceRoleKey);
    const authUrl = new URL('https://melhorenvio.com.br/oauth/authorize');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'shipping-calculate');
    authUrl.searchParams.set('state', signedState);
    return Response.redirect(authUrl.toString(), 302);
  }

  if (code) {
    if (!state || !(await verifyState(state, serviceRoleKey))) {
      return htmlPage('Autorização inválida', 'Parâmetro state inválido ou expirado. Inicie o fluxo novamente.', 400);
    }

    const tokenResp = await fetch('https://melhorenvio.com.br/oauth/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'USE BM Catalogo (use_bm.__)',
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code,
      }),
    });

    if (!tokenResp.ok) {
      return htmlPage('Falha na autorização', 'Não foi possível trocar o código de autorização no Melhor Envio.', 400);
    }

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token || !tokenData.refresh_token) {
      return htmlPage('Resposta incompleta', 'O Melhor Envio não retornou os tokens OAuth esperados.', 400);
    }

    const expiresAt = new Date(Date.now() + Number(tokenData.expires_in ?? 2592000) * 1000).toISOString();
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await supabase.from('shipping_oauth_tokens').upsert({
      provider: 'melhor_envio',
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: expiresAt,
    });

    if (error) {
      return htmlPage('Erro ao salvar credencial', 'Não foi possível armazenar a autorização no servidor.', 500);
    }

    return htmlPage(
      'Melhor Envio autorizado',
      'Autorização concluída com permissão mínima de cotação (shipping-calculate). Você já pode fechar esta aba e testar o frete no catálogo.',
      200
    );
  }

  return htmlPage(
    'Fluxo OAuth Melhor Envio',
    'Use ?action=authorize para iniciar a autorização oficial da conta Melhor Envio.',
    200
  );
});
