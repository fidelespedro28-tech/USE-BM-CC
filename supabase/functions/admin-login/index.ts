// Supabase Edge Function: admin-login
// Autentica o administrador por nome de usuário mantendo a identidade interna do Supabase Auth privada no servidor.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
};

function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  try {
    const payload = (await req.json()) as { username?: unknown; password?: unknown };
    const username = typeof payload.username === 'string' ? payload.username.trim().toLowerCase() : '';
    const password = typeof payload.password === 'string' ? payload.password : '';

    if (!username || !password || username.length > 64 || password.length > 256) {
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const expectedUsername = (Deno.env.get('ADMIN_LOGIN_USERNAME') ?? '').trim().toLowerCase();
    const internalAuthEmail = (Deno.env.get('ADMIN_LOGIN_EMAIL') ?? '').trim().toLowerCase();

    if (!supabaseUrl || !anonKey || !serviceRoleKey || !expectedUsername || !internalAuthEmail) {
      return jsonResponse({ error: 'Serviço de autenticação administrativa indisponível.' }, 503);
    }

    if (!safeEqual(username, expectedUsername)) {
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await authClient.auth.signInWithPassword({
      email: internalAuthEmail,
      password,
    });

    if (error || !data.session || !data.user) {
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401);
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: adminRow, error: adminError } = await serviceClient
      .from('admin_users')
      .select('user_id')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (adminError || !adminRow) {
      return jsonResponse({ error: 'Acesso administrativo não autorizado.' }, 403);
    }

    return jsonResponse(
      {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      },
      200
    );
  } catch {
    return jsonResponse({ error: 'Falha ao processar solicitação de login.' }, 400);
  }
});
