import type {
  CartItem,
  DashboardMetrics,
  FinancialCategory,
  FinancialKind,
  OrderInquiryStatus,
  ShippingQuote,
  StockMovementType,
} from './catalog';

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
      product_costs: {
        Row: {
          product_id: string;
          cost_price: number;
          updated_at: string;
        };
        Insert: {
          product_id: string;
          cost_price?: number;
          updated_at?: string;
        };
        Update: {
          product_id?: string;
          cost_price?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'product_costs_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: true;
            referencedRelation: 'products';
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
      stock_movements: {
        Row: {
          id: string;
          product_id: string;
          variant_id: string;
          movement_type: StockMovementType;
          quantity_delta: number;
          previous_stock: number;
          new_stock: number;
          reason: string;
          reference_id: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          variant_id: string;
          movement_type: StockMovementType;
          quantity_delta: number;
          previous_stock: number;
          new_stock: number;
          reason?: string;
          reference_id?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          variant_id?: string;
          movement_type?: StockMovementType;
          quantity_delta?: number;
          previous_stock?: number;
          new_stock?: number;
          reason?: string;
          reference_id?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      sales: {
        Row: {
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
          confirmed_by: string | null;
          confirmed_at: string;
          cancelled_at: string | null;
          cancel_reason: string;
        };
        Insert: {
          id?: string;
          inquiry_id?: string | null;
          status?: 'confirmada' | 'cancelada';
          subtotal: number;
          shipping_amount?: number;
          discount_amount?: number;
          total_amount: number;
          total_cost?: number;
          customer_name?: string;
          customer_note?: string;
          confirmed_by?: string | null;
          confirmed_at?: string;
          cancelled_at?: string | null;
          cancel_reason?: string;
        };
        Update: {
          id?: string;
          inquiry_id?: string | null;
          status?: 'confirmada' | 'cancelada';
          subtotal?: number;
          shipping_amount?: number;
          discount_amount?: number;
          total_amount?: number;
          total_cost?: number;
          customer_name?: string;
          customer_note?: string;
          confirmed_by?: string | null;
          confirmed_at?: string;
          cancelled_at?: string | null;
          cancel_reason?: string;
        };
        Relationships: [];
      };
      sale_items: {
        Row: {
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
        };
        Insert: {
          id?: string;
          sale_id: string;
          product_id?: string | null;
          variant_id?: string | null;
          product_name: string;
          size?: string;
          color?: string;
          sku?: string;
          quantity: number;
          unit_price: number;
          unit_cost?: number;
          line_total: number;
          line_cost?: number;
        };
        Update: {
          id?: string;
          sale_id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          product_name?: string;
          size?: string;
          color?: string;
          sku?: string;
          quantity?: number;
          unit_price?: number;
          unit_cost?: number;
          line_total?: number;
          line_cost?: number;
        };
        Relationships: [];
      };
      financial_transactions: {
        Row: {
          id: string;
          kind: FinancialKind;
          category: FinancialCategory;
          description: string;
          amount: number;
          sale_id: string | null;
          occurred_at: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          kind: FinancialKind;
          category: FinancialCategory;
          description: string;
          amount: number;
          sale_id?: string | null;
          occurred_at?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          kind?: FinancialKind;
          category?: FinancialCategory;
          description?: string;
          amount?: number;
          sale_id?: string | null;
          occurred_at?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          details: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string;
          details?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string;
          details?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [];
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
      adjust_variant_stock: {
        Args: {
          p_variant_id: string;
          p_movement_type: 'entrada' | 'saida' | 'ajuste';
          p_quantity: number;
          p_reason: string;
        };
        Returns: number;
      };
      confirm_sale: {
        Args: {
          p_inquiry_id?: string | null;
          p_items: { variantId: string; quantity: number }[];
          p_shipping_amount?: number;
          p_discount_amount?: number;
          p_customer_name?: string;
          p_customer_note?: string;
        };
        Returns: string;
      };
      cancel_sale: {
        Args: {
          p_sale_id: string;
          p_reason?: string;
        };
        Returns: undefined;
      };
      get_admin_dashboard: {
        Args: {
          p_start: string;
          p_end: string;
        };
        Returns: DashboardMetrics;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
