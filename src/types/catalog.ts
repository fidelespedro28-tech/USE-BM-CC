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
