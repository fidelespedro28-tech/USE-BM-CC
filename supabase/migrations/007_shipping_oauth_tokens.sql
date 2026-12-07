-- USE BM — Migration 007: Armazenamento estritamente server-side de tokens OAuth (Melhor Envio)
-- RLS ativado sem policies para anon/authenticated: acessível exclusivamente via service_role nas Edge Functions.

create table if not exists public.shipping_oauth_tokens (
  provider text primary key,
  access_token text not null,
  refresh_token text not null default '',
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_shipping_oauth_tokens_updated_at on public.shipping_oauth_tokens;
create trigger trg_shipping_oauth_tokens_updated_at
  before update on public.shipping_oauth_tokens
  for each row execute function public.set_updated_at();

alter table public.shipping_oauth_tokens enable row level security;
