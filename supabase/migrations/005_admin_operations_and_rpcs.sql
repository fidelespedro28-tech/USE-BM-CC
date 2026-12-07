-- USE BM — Migration 005: Custos privados, movimentos de estoque por variante, vendas, financeiro, auditoria e RPCs atômicas
-- Não destrutiva: preserva todas as tabelas e dados existentes.

-- 1. Custos de produto em tabela privada separada (nunca exposta ao catálogo público)
create table if not exists public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_price numeric(10, 2) not null default 0 check (cost_price >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_product_costs_updated_at on public.product_costs;
create trigger trg_product_costs_updated_at
  before update on public.product_costs
  for each row execute function public.set_updated_at();

alter table public.product_costs enable row level security;

drop policy if exists "Admin manage product costs" on public.product_costs;
create policy "Admin manage product costs"
  on public.product_costs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Movimentos de estoque por variante/SKU
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  movement_type text not null check (movement_type in ('entrada', 'saida', 'ajuste', 'venda', 'cancelamento_venda')),
  quantity_delta integer not null check (quantity_delta <> 0),
  previous_stock integer not null check (previous_stock >= 0),
  new_stock integer not null check (new_stock >= 0),
  reason text not null default '',
  reference_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_variant_created
  on public.stock_movements (variant_id, created_at desc);

create index if not exists idx_stock_movements_product_created
  on public.stock_movements (product_id, created_at desc);

alter table public.stock_movements enable row level security;

drop policy if exists "Admin manage stock movements" on public.stock_movements;
create policy "Admin manage stock movements"
  on public.stock_movements for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Vendas confirmadas e itens da venda (histórico imutável; cancelamento preserva registro)
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid references public.order_inquiries(id) on delete set null,
  status text not null default 'confirmada' check (status in ('confirmada', 'cancelada')),
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  shipping_amount numeric(10, 2) not null default 0 check (shipping_amount >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  total_cost numeric(10, 2) not null default 0 check (total_cost >= 0),
  customer_name text not null default '',
  customer_note text not null default '',
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancel_reason text not null default ''
);

create index if not exists idx_sales_status_confirmed
  on public.sales (status, confirmed_at desc);

alter table public.sales enable row level security;

drop policy if exists "Admin read insert update sales" on public.sales;
create policy "Admin read insert update sales"
  on public.sales for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin insert sales" on public.sales;
create policy "Admin insert sales"
  on public.sales for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admin update sales" on public.sales;
create policy "Admin update sales"
  on public.sales for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  size text not null default '',
  color text not null default '',
  sku text not null default '',
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  unit_cost numeric(10, 2) not null default 0 check (unit_cost >= 0),
  line_total numeric(10, 2) not null check (line_total >= 0),
  line_cost numeric(10, 2) not null default 0 check (line_cost >= 0)
);

create index if not exists idx_sale_items_sale
  on public.sale_items (sale_id);

alter table public.sale_items enable row level security;

drop policy if exists "Admin manage sale items" on public.sale_items;
create policy "Admin manage sale items"
  on public.sale_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Transações financeiras (entradas, despesas por categoria e estornos)
create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('entrada', 'despesa', 'estorno')),
  category text not null check (category in ('venda', 'fornecedores', 'frete', 'embalagem', 'marketing', 'taxas', 'outros')),
  description text not null,
  amount numeric(10, 2) not null check (amount >= 0),
  sale_id uuid references public.sales(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_financial_occurred_kind
  on public.financial_transactions (occurred_at desc, kind);

alter table public.financial_transactions enable row level security;

drop policy if exists "Admin manage financial transactions" on public.financial_transactions;
create policy "Admin manage financial transactions"
  on public.financial_transactions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Auditoria de ações administrativas
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created
  on public.admin_audit_logs (created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admin manage audit logs" on public.admin_audit_logs;
create policy "Admin manage audit logs"
  on public.admin_audit_logs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6. RPC atômica: movimentação de estoque por variante
create or replace function public.adjust_variant_stock(
  p_variant_id uuid,
  p_movement_type text,
  p_quantity integer,
  p_reason text default ''
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_variant public.product_variants%rowtype;
  v_delta integer;
  v_next_stock integer;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo negado';
  end if;

  if p_movement_type not in ('entrada', 'saida', 'ajuste') then
    raise exception 'Tipo de movimentação inválido';
  end if;

  if trim(coalesce(p_reason, '')) = '' then
    raise exception 'Informe o motivo da movimentação de estoque';
  end if;

  select * into v_variant
  from public.product_variants
  where id = p_variant_id
  for update;

  if not found then
    raise exception 'Variante não encontrada';
  end if;

  if p_movement_type = 'entrada' then
    if p_quantity <= 0 then
      raise exception 'Quantidade de entrada deve ser maior que zero';
    end if;
    v_delta := p_quantity;
    v_next_stock := v_variant.stock + p_quantity;
  elsif p_movement_type = 'saida' then
    if p_quantity <= 0 then
      raise exception 'Quantidade de saída deve ser maior que zero';
    end if;
    if v_variant.stock < p_quantity then
      raise exception 'Estoque insuficiente na variante (% disponível)', v_variant.stock;
    end if;
    v_delta := -p_quantity;
    v_next_stock := v_variant.stock - p_quantity;
  else
    if p_quantity < 0 then
      raise exception 'Estoque ajustado não pode ser negativo';
    end if;
    v_delta := p_quantity - v_variant.stock;
    if v_delta = 0 then
      return v_variant.stock;
    end if;
    v_next_stock := p_quantity;
  end if;

  update public.product_variants
  set stock = v_next_stock
  where id = p_variant_id;

  insert into public.stock_movements (
    product_id, variant_id, movement_type, quantity_delta, previous_stock, new_stock, reason, created_by
  ) values (
    v_variant.product_id, p_variant_id, p_movement_type, v_delta, v_variant.stock, v_next_stock, trim(p_reason), auth.uid()
  );

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'stock_' || p_movement_type,
    'product_variant',
    p_variant_id::text,
    jsonb_build_object('previous_stock', v_variant.stock, 'new_stock', v_next_stock, 'reason', trim(p_reason))
  );

  return v_next_stock;
end;
$$;

revoke all on function public.adjust_variant_stock(uuid, text, integer, text) from public, anon;
grant execute on function public.adjust_variant_stock(uuid, text, integer, text) to authenticated;

-- 7. RPC atômica: confirmar venda (valida estoque real, grava venda/itens, baixa variante, registra movimento, financeiro e auditoria)
create or replace function public.confirm_sale(
  p_inquiry_id uuid default null,
  p_items jsonb default '[]'::jsonb,
  p_shipping_amount numeric default 0,
  p_discount_amount numeric default 0,
  p_customer_name text default '',
  p_customer_note text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item jsonb;
  v_variant_id uuid;
  v_qty integer;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_unit_price numeric(10, 2);
  v_unit_cost numeric(10, 2);
  v_subtotal numeric(10, 2) := 0;
  v_total_cost numeric(10, 2) := 0;
  v_total_amount numeric(10, 2);
  v_sale_id uuid;
  v_inquiry_status text;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo negado';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Selecione ao menos um item válido para confirmar a venda';
  end if;

  if coalesce(p_shipping_amount, 0) < 0 or coalesce(p_discount_amount, 0) < 0 then
    raise exception 'Frete e desconto não podem ser negativos';
  end if;

  if p_inquiry_id is not null then
    select status into v_inquiry_status
    from public.order_inquiries
    where id = p_inquiry_id
    for update;

    if not found then
      raise exception 'Consulta de pedido não encontrada';
    end if;

    if v_inquiry_status = 'venda_confirmada' then
      raise exception 'Esta consulta já foi convertida em venda confirmada';
    end if;
  end if;

  -- Primeira passagem: travar variantes, validar estoque e somar totais
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item ->> 'variantId')::uuid;
    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);

    if v_variant_id is null or v_qty <= 0 then
      raise exception 'Item inválido na venda';
    end if;

    select * into v_variant
    from public.product_variants
    where id = v_variant_id
    for update;

    if not found then
      raise exception 'Variante % não encontrada', v_variant_id;
    end if;

    select * into v_product
    from public.products
    where id = v_variant.product_id;

    if not found then
      raise exception 'Produto da variante % não encontrado', v_variant_id;
    end if;

    if v_variant.stock <= 0 or v_variant.stock < v_qty then
      raise exception 'Estoque insuficiente para "%": % disponível(is), solicitado %',
        v_product.name, v_variant.stock, v_qty;
    end if;

    v_unit_price := coalesce(v_product.promo_price, v_product.price);
    select coalesce(pc.cost_price, 0) into v_unit_cost
    from public.product_costs pc
    where pc.product_id = v_product.id;
    v_unit_cost := coalesce(v_unit_cost, 0);

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_total_cost := v_total_cost + (v_unit_cost * v_qty);
  end loop;

  v_total_amount := greatest(0, v_subtotal + coalesce(p_shipping_amount, 0) - coalesce(p_discount_amount, 0));

  insert into public.sales (
    inquiry_id, status, subtotal, shipping_amount, discount_amount, total_amount, total_cost,
    customer_name, customer_note, confirmed_by
  ) values (
    p_inquiry_id, 'confirmada', v_subtotal, coalesce(p_shipping_amount, 0), coalesce(p_discount_amount, 0),
    v_total_amount, v_total_cost, trim(coalesce(p_customer_name, '')), trim(coalesce(p_customer_note, '')), auth.uid()
  )
  returning id into v_sale_id;

  -- Segunda passagem: gravar itens, baixar estoque e registrar movimentos
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item ->> 'variantId')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;

    select * into v_variant from public.product_variants where id = v_variant_id;
    select * into v_product from public.products where id = v_variant.product_id;

    v_unit_price := coalesce(v_product.promo_price, v_product.price);
    select coalesce(pc.cost_price, 0) into v_unit_cost
    from public.product_costs pc
    where pc.product_id = v_product.id;
    v_unit_cost := coalesce(v_unit_cost, 0);

    insert into public.sale_items (
      sale_id, product_id, variant_id, product_name, size, color, sku,
      quantity, unit_price, unit_cost, line_total, line_cost
    ) values (
      v_sale_id, v_product.id, v_variant.id, v_product.name, v_variant.size, v_variant.color, v_variant.sku,
      v_qty, v_unit_price, v_unit_cost, v_unit_price * v_qty, v_unit_cost * v_qty
    );

    update public.product_variants
    set stock = stock - v_qty
    where id = v_variant.id;

    insert into public.stock_movements (
      product_id, variant_id, movement_type, quantity_delta, previous_stock, new_stock, reason, reference_id, created_by
    ) values (
      v_product.id, v_variant.id, 'venda', -v_qty, v_variant.stock, v_variant.stock - v_qty,
      'Venda confirmada #' || left(v_sale_id::text, 8), v_sale_id, auth.uid()
    );
  end loop;

  insert into public.financial_transactions (
    kind, category, description, amount, sale_id, occurred_at, created_by
  ) values (
    'entrada', 'venda', 'Venda confirmada #' || left(v_sale_id::text, 8), v_total_amount, v_sale_id, now(), auth.uid()
  );

  if p_inquiry_id is not null then
    update public.order_inquiries
    set status = 'venda_confirmada'
    where id = p_inquiry_id;
  end if;

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'sale_confirmed',
    'sale',
    v_sale_id::text,
    jsonb_build_object('inquiry_id', p_inquiry_id, 'total_amount', v_total_amount, 'total_cost', v_total_cost)
  );

  return v_sale_id;
end;
$$;

revoke all on function public.confirm_sale(uuid, jsonb, numeric, numeric, text, text) from public, anon;
grant execute on function public.confirm_sale(uuid, jsonb, numeric, numeric, text, text) to authenticated;

-- 8. RPC atômica: cancelar venda preservando histórico, estornando estoque e financeiro
create or replace function public.cancel_sale(
  p_sale_id uuid,
  p_reason text default ''
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sale public.sales%rowtype;
  v_item public.sale_items%rowtype;
  v_variant public.product_variants%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo negado';
  end if;

  select * into v_sale
  from public.sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'Venda não encontrada';
  end if;

  if v_sale.status = 'cancelada' then
    raise exception 'Esta venda já está cancelada';
  end if;

  update public.sales
  set
    status = 'cancelada',
    cancelled_at = now(),
    cancel_reason = trim(coalesce(p_reason, ''))
  where id = p_sale_id;

  for v_item in
    select * from public.sale_items where sale_id = p_sale_id
  loop
    if v_item.variant_id is not null then
      select * into v_variant
      from public.product_variants
      where id = v_item.variant_id
      for update;

      if found then
        update public.product_variants
        set stock = stock + v_item.quantity
        where id = v_variant.id;

        insert into public.stock_movements (
          product_id, variant_id, movement_type, quantity_delta, previous_stock, new_stock, reason, reference_id, created_by
        ) values (
          v_variant.product_id, v_variant.id, 'cancelamento_venda', v_item.quantity,
          v_variant.stock, v_variant.stock + v_item.quantity,
          'Cancelamento da venda #' || left(p_sale_id::text, 8), p_sale_id, auth.uid()
        );
      end if;
    end if;
  end loop;

  insert into public.financial_transactions (
    kind, category, description, amount, sale_id, occurred_at, created_by
  ) values (
    'estorno', 'venda', 'Estorno venda cancelada #' || left(p_sale_id::text, 8), v_sale.total_amount, p_sale_id, now(), auth.uid()
  );

  if v_sale.inquiry_id is not null then
    update public.order_inquiries
    set status = 'cancelado'
    where id = v_sale.inquiry_id;
  end if;

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'sale_cancelled',
    'sale',
    p_sale_id::text,
    jsonb_build_object('reason', trim(coalesce(p_reason, '')), 'total_amount', v_sale.total_amount)
  );
end;
$$;

revoke all on function public.cancel_sale(uuid, text) from public, anon;
grant execute on function public.cancel_sale(uuid, text) to authenticated;

-- 9. RPC de métricas reais do Dashboard e Financeiro no banco (sem cálculo só no frontend)
create or replace function public.get_admin_dashboard(
  p_start timestamptz,
  p_end timestamptz
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_sales_count integer := 0;
  v_revenue numeric(12, 2) := 0;
  v_cogs numeric(12, 2) := 0;
  v_units_sold integer := 0;
  v_manual_inflows numeric(12, 2) := 0;
  v_expenses numeric(12, 2) := 0;
  v_available_products integer := 0;
  v_available_units integer := 0;
  v_inventory_retail numeric(12, 2) := 0;
  v_inventory_cost numeric(12, 2) := 0;
  v_pending_inquiries integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo negado';
  end if;

  select
    count(*)::integer,
    coalesce(sum(total_amount), 0),
    coalesce(sum(total_cost), 0)
  into v_sales_count, v_revenue, v_cogs
  from public.sales
  where status = 'confirmada'
    and confirmed_at >= p_start
    and confirmed_at <= p_end;

  select coalesce(sum(si.quantity), 0)::integer
  into v_units_sold
  from public.sale_items si
  join public.sales s on s.id = si.sale_id
  where s.status = 'confirmada'
    and s.confirmed_at >= p_start
    and s.confirmed_at <= p_end;

  select coalesce(sum(amount), 0)
  into v_manual_inflows
  from public.financial_transactions
  where kind = 'entrada'
    and category <> 'venda'
    and occurred_at >= p_start
    and occurred_at <= p_end;

  select coalesce(sum(amount), 0)
  into v_expenses
  from public.financial_transactions
  where kind = 'despesa'
    and occurred_at >= p_start
    and occurred_at <= p_end;

  select
    count(distinct p.id) filter (where v.stock > 0)::integer,
    coalesce(sum(v.stock), 0)::integer,
    coalesce(sum(v.stock * coalesce(p.promo_price, p.price)), 0),
    coalesce(sum(v.stock * coalesce(pc.cost_price, 0)), 0)
  into v_available_products, v_available_units, v_inventory_retail, v_inventory_cost
  from public.products p
  join public.product_variants v on v.product_id = p.id and v.active = true
  left join public.product_costs pc on pc.product_id = p.id
  where p.active = true;

  select count(*)::integer
  into v_pending_inquiries
  from public.order_inquiries
  where status in ('recebido', 'em_atendimento');

  return jsonb_build_object(
    'confirmed_sales_count', v_sales_count,
    'revenue', v_revenue,
    'manual_inflows', v_manual_inflows,
    'expenses', v_expenses,
    'cogs', v_cogs,
    'gross_profit', v_revenue - v_cogs,
    'net_profit', v_revenue + v_manual_inflows - v_cogs - v_expenses,
    'units_sold', v_units_sold,
    'available_products_count', v_available_products,
    'available_units_count', v_available_units,
    'inventory_retail_value', v_inventory_retail,
    'inventory_cost_value', v_inventory_cost,
    'pending_inquiries_count', v_pending_inquiries
  );
end;
$$;

revoke all on function public.get_admin_dashboard(timestamptz, timestamptz) from public, anon;
grant execute on function public.get_admin_dashboard(timestamptz, timestamptz) to authenticated;
