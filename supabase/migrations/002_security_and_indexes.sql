-- USE BM — Migration 002: Endurecimento de RLS (admin_users), índices, search_path e limites de Storage
-- Não destrutiva: preserva dados existentes.

-- 1. Tabela de administradores autorizados (diferencia usuário autenticado comum de admin)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Nenhuma policy pública em admin_users; leitura apenas pelo próprio usuário para checagem se necessário
drop policy if exists "Admin read own record" on public.admin_users;
create policy "Admin read own record"
  on public.admin_users for select
  to authenticated
  using ( (select auth.uid()) = user_id );

-- 2. Função auxiliar segura (SECURITY INVOKER respeitando RLS de admin_users)
create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 3. Corrigir search_path da função set_updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 4. Índices de performance e integridade referencial
create index if not exists idx_products_category_active
  on public.products (category_id, active);

create index if not exists idx_variants_product_active
  on public.product_variants (product_id, active);

create index if not exists idx_inquiries_status_created
  on public.order_inquiries (status, created_at desc);

-- 5. Substituir policies amplas (to authenticated using true) por public.is_admin()
drop policy if exists "Admin manage categories" on public.categories;
create policy "Admin manage categories"
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin manage products" on public.products;
create policy "Admin manage products"
  on public.products for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin manage variants" on public.product_variants;
create policy "Admin manage variants"
  on public.product_variants for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin manage store settings" on public.store_settings;
create policy "Admin manage store settings"
  on public.store_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin manage order inquiries" on public.order_inquiries;
create policy "Admin manage order inquiries"
  on public.order_inquiries for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Endurecer bucket product-images (somente WebP até 5 MB e escrita apenas por admin)
update storage.buckets
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/webp']
where id = 'product-images';

drop policy if exists "Authenticated upload product images" on storage.objects;
drop policy if exists "Admin upload product images" on storage.objects;
create policy "Admin upload product images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin update product images" on storage.objects;
create policy "Admin update product images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Authenticated delete product images" on storage.objects;
drop policy if exists "Admin delete product images" on storage.objects;
create policy "Admin delete product images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
