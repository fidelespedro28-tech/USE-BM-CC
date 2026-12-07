export interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  active: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  active: boolean;
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string;
  price: number;
  promo_price: number | null;
  image_url: string;
  weight_grams: number | null;
  width_cm: number | null;
  height_cm: number | null;
  length_cm: number | null;
  active: boolean;
  variants?: ProductVariant[];
  cost_price?: number;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  whatsapp_url: string;
  whatsapp_number: string;
  origin_cep: string;
  shipping_provider: string;
}

export interface ShippingQuote {
  id: string;
  name: string;
  company: string;
  price: number;
  deliveryDays: number;
  quoteToken?: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  size: string;
  color: string;
  sku: string;
  unitPrice: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

export type OrderInquiryStatus = 'recebido' | 'em_atendimento' | 'venda_confirmada' | 'cancelado';

export interface OrderInquiry {
  id: string;
  items: CartItem[];
  subtotal: number;
  destination_cep: string;
  shipping_quote: ShippingQuote | null;
  customer_note: string;
  status: OrderInquiryStatus;
  created_at: string;
}

export type StockMovementType = 'entrada' | 'saida' | 'ajuste' | 'venda' | 'cancelamento_venda';

export interface StockMovement {
  id: string;
  product_id: string;
  variant_id: string;
  movement_type: StockMovementType;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  reference_id: string | null;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  size: string;
  color: string;
  sku: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
  line_cost: number;
}

export interface Sale {
  id: string;
  inquiry_id: string | null;
  status: 'confirmada' | 'cancelada';
  subtotal: number;
  shipping_amount: number;
  discount_amount: number;
  total_amount: number;
  total_cost: number;
  customer_name: string;
  customer_note: string;
  confirmed_at: string;
  cancelled_at: string | null;
  cancel_reason: string;
  items?: SaleItem[];
}

export type FinancialKind = 'entrada' | 'despesa' | 'estorno';
export type FinancialCategory =
  | 'venda'
  | 'fornecedores'
  | 'frete'
  | 'embalagem'
  | 'marketing'
  | 'taxas'
  | 'outros';

export interface FinancialTransaction {
  id: string;
  kind: FinancialKind;
  category: FinancialCategory;
  description: string;
  amount: number;
  sale_id: string | null;
  occurred_at: string;
  created_at: string;
}

export interface DashboardMetrics {
  confirmed_sales_count: number;
  revenue: number;
  manual_inflows: number;
  expenses: number;
  cogs: number;
  gross_profit: number;
  net_profit: number;
  units_sold: number;
  available_products_count: number;
  available_units_count: number;
  inventory_retail_value: number;
  inventory_cost_value: number;
  pending_inquiries_count: number;
}
