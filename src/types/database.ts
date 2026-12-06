import type { CartItem, OrderInquiryStatus, ShippingQuote } from './catalog';

export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          sort_order: number;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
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
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id?: string | null;
          name: string;
          slug: string;
          description?: string;
          price: number;
          promo_price?: number | null;
          image_url?: string;
          weight_grams?: number | null;
          width_cm?: number | null;
          height_cm?: number | null;
          length_cm?: number | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string | null;
          name?: string;
          slug?: string;
          description?: string;
          price?: number;
          promo_price?: number | null;
          image_url?: string;
          weight_grams?: number | null;
          width_cm?: number | null;
          height_cm?: number | null;
          length_cm?: number | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          }
        ];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          size: string;
          color: string;
          stock: number;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          sku?: string;
          size?: string;
          color?: string;
          stock?: number;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          sku?: string;
          size?: string;
          color?: string;
          stock?: number;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_variants_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          }
        ];
      };
      store_settings: {
        Row: {
          id: number;
          store_name: string;
          whatsapp_url: string;
          whatsapp_number: string;
          origin_cep: string;
          shipping_provider: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          store_name?: string;
          whatsapp_url?: string;
          whatsapp_number?: string;
          origin_cep?: string;
          shipping_provider?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          store_name?: string;
          whatsapp_url?: string;
          whatsapp_number?: string;
          origin_cep?: string;
          shipping_provider?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_inquiries: {
        Row: {
          id: string;
          items: CartItem[];
          subtotal: number;
          destination_cep: string;
          shipping_quote: ShippingQuote | null;
          customer_note: string;
          status: OrderInquiryStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          items: CartItem[];
          subtotal: number;
          destination_cep?: string;
          shipping_quote?: ShippingQuote | null;
          customer_note?: string;
          status?: OrderInquiryStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          items?: CartItem[];
          subtotal?: number;
          destination_cep?: string;
          shipping_quote?: ShippingQuote | null;
          customer_note?: string;
          status?: OrderInquiryStatus;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_users: {
        Row: {
          user_id: string;
          email: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          email?: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
