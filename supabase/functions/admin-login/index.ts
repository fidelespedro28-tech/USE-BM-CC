// Supabase Edge Function: admin-login
// Autentica o administrador por nome de usuário mantendo a identidade interna do Supabase Auth privada no servidor.
// Inclui proteção contra brute-force por IP, comparação em tempo constante e validação server-side de admin_users.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RATE_WINDOW_MS = 60_000;
const MAX_ATTEMPTS_PER_WINDOW = 6;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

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
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  };
}

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) return false;
  return entry.count >= MAX_ATTEMPTS_PER_WINDOW;
}

function recordFailure(ip: string) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip: string) {
  failedAttempts.delete(ip);
}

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

function jsonResponse(body: Record<string, unknown>, corsHeaders: Record<string, string>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, corsHeaders, 405);
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: 'Muitas tentativas de login. Aguarde 1 minuto e tente novamente.' }),
      {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': '60' },
      }
    );
  }

  try {
    const payload = (await req.json()) as { username?: unknown; password?: unknown };
    const username = typeof payload.username === 'string' ? payload.username.trim().toLowerCase() : '';
    const password = typeof payload.password === 'string' ? payload.password : '';

    if (!username || !password || username.length > 64 || password.length > 256) {
      recordFailure(clientIp);
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, corsHeaders, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const expectedUsername = (Deno.env.get('ADMIN_LOGIN_USERNAME') ?? '').trim().toLowerCase();
    const internalAuthEmail = (Deno.env.get('ADMIN_LOGIN_EMAIL') ?? '').trim().toLowerCase();

    if (!supabaseUrl || !anonKey || !serviceRoleKey || !expectedUsername || !internalAuthEmail) {
      return jsonResponse({ error: 'Serviço de autenticação administrativa indisponível.' }, corsHeaders, 503);
    }

    if (!safeEqual(username, expectedUsername)) {
      recordFailure(clientIp);
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, corsHeaders, 401);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await authClient.auth.signInWithPassword({
      email: internalAuthEmail,
      password,
    });

    if (error || !data.session || !data.user) {
      recordFailure(clientIp);
      return jsonResponse({ error: 'Usuário ou senha inválidos.' }, corsHeaders, 401);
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
      recordFailure(clientIp);
      return jsonResponse({ error: 'Acesso administrativo não autorizado.' }, corsHeaders, 403);
    }

    clearFailures(clientIp);
    return jsonResponse(
      {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      },
      corsHeaders,
      200
    );
  } catch {
    return jsonResponse({ error: 'Falha ao processar solicitação de login.' }, corsHeaders, 400);
  }
});
