-- USE BM — Schema inicial do Catálogo Digital e Painel Administrativo
-- Sem dados fictícios de produtos, preços ou vendas.

create extension if not exists "pgcrypto";

-- 1. Categorias
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Produtos
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text default '',
  price numeric(10, 2) not null check (price >= 0),
  promo_price numeric(10, 2) check (promo_price is null or promo_price >= 0),
  image_url text default '',
  weight_grams integer check (weight_grams is null or weight_grams > 0),
  width_cm numeric(6, 2) check (width_cm is null or width_cm > 0),
  height_cm numeric(6, 2) check (height_cm is null or height_cm > 0),
  length_cm numeric(6, 2) check (length_cm is null or length_cm > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Variações reais (tamanho, cor, SKU, estoque)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text default '',
  size text default '',
  color text default '',
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Configurações da loja (sem segredos de API)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'USE BM',
  whatsapp_url text not null default 'https://wa.me/message/LNL7WWL6C3G3I1',
  whatsapp_number text default '',
  origin_cep text default '',
  shipping_provider text default 'melhor_envio',
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id, store_name, whatsapp_url)
values (1, 'USE BM', 'https://wa.me/message/LNL7WWL6C3G3I1')
on conflict (id) do nothing;

-- 5. Solicitações de pedido enviadas ao WhatsApp (distintas de venda confirmada)
create table if not exists public.order_inquiries (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null,
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  destination_cep text default '',
  shipping_quote jsonb,
  customer_note text default '',
  status text not null default 'recebido'
    check (status in ('recebido', 'em_atendimento', 'venda_confirmada', 'cancelado')),
  created_at timestamptz not null default now()
);

-- Trigger de updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- RLS
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.store_settings enable row level security;
alter table public.order_inquiries enable row level security;

-- Leitura pública apenas do conteúdo ativo e campos seguros
drop policy if exists "Public read active categories" on public.categories;
create policy "Public read active categories"
  on public.categories for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products"
  on public.products for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Public read active variants" on public.product_variants;
create policy "Public read active variants"
  on public.product_variants for select
  to anon, authenticated
  using (
    active = true
    and exists (
      select 1 from public.products p
      where p.id = product_variants.product_id and p.active = true
    )
  );

drop policy if exists "Public read store settings" on public.store_settings;
create policy "Public read store settings"
  on public.store_settings for select
  to anon, authenticated
  using (id = 1);

-- Público pode registrar apenas uma solicitação inicial (nunca ler solicitações de terceiros)
drop policy if exists "Public insert order inquiry" on public.order_inquiries;
create policy "Public insert order inquiry"
  on public.order_inquiries for insert
  to anon, authenticated
  with check (status = 'recebido' and subtotal >= 0);

-- Administração completa apenas para usuário autenticado (proprietário)
drop policy if exists "Admin manage categories" on public.categories;
create policy "Admin manage categories"
  on public.categories for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin manage products" on public.products;
create policy "Admin manage products"
  on public.products for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin manage variants" on public.product_variants;
create policy "Admin manage variants"
  on public.product_variants for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin manage store settings" on public.store_settings;
create policy "Admin manage store settings"
  on public.store_settings for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin manage order inquiries" on public.order_inquiries;
create policy "Admin manage order inquiries"
  on public.order_inquiries for all
  to authenticated
  using (true)
  with check (true);

-- Bucket de imagens de produto (WebP)
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated upload product images" on storage.objects;
create policy "Authenticated upload product images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images');

drop policy if exists "Authenticated delete product images" on storage.objects;
create policy "Authenticated delete product images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images');
