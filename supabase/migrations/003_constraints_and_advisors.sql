-- USE BM — Migration 003: Constraints de integridade para produção (não destrutiva)

-- 1. Preço promocional nunca pode ser maior que o preço base
alter table public.products
  drop constraint if exists chk_products_promo_lte_price;

alter table public.products
  add constraint chk_products_promo_lte_price
  check (promo_price is null or promo_price <= price);

-- 2. Solicitação de pedido deve conter ao menos 1 item válido em array JSON
alter table public.order_inquiries
  drop constraint if exists chk_order_inquiries_items_nonempty;

alter table public.order_inquiries
  add constraint chk_order_inquiries_items_nonempty
  check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0);

-- 3. CEP de origem e telefone internacional devem respeitar formato válido quando preenchidos
alter table public.store_settings
  drop constraint if exists chk_store_settings_origin_cep;

alter table public.store_settings
  add constraint chk_store_settings_origin_cep
  check (origin_cep = '' or origin_cep ~ '^[0-9]{8}$');

alter table public.store_settings
  drop constraint if exists chk_store_settings_whatsapp_number;

alter table public.store_settings
  add constraint chk_store_settings_whatsapp_number
  check (whatsapp_number = '' or whatsapp_number ~ '^[0-9]{10,15}$');
