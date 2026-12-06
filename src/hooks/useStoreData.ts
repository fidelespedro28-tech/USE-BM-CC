import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Category, Product, StoreSettings } from '../types/catalog';

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'USE BM',
  whatsapp_url: 'https://wa.me/message/LNL7WWL6C3G3I1',
  whatsapp_number: '',
  origin_cep: '',
  shipping_provider: 'melhor_envio',
};

export function useStoreData() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      if (import.meta.env.DEV) {
        const demo = await import('../data/devDemo');
        setCategories(demo.DEV_DEMO_CATEGORIES);
        setProducts(demo.DEV_DEMO_PRODUCTS);
        setIsDemoMode(true);
      } else {
        setCategories([]);
        setProducts([]);
        setIsDemoMode(false);
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setIsDemoMode(false);

    const timeoutId = window.setTimeout(() => {
      setLoading(false);
      setError('Tempo esgotado ao carregar o catálogo. Verifique sua conexão e tente novamente.');
    }, 12000);

    try {
      const [catRes, prodRes, varRes, setRes] = await Promise.all([
        supabase.from('categories').select('*').eq('active', true).order('sort_order', { ascending: true }),
        supabase.from('products').select('*').eq('active', true).order('created_at', { ascending: false }),
        supabase.from('product_variants').select('*').eq('active', true),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

      window.clearTimeout(timeoutId);

      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;

      const variantsByProduct = new Map<string, Product['variants']>();
      for (const v of varRes.data ?? []) {
        const list = variantsByProduct.get(v.product_id) ?? [];
        list.push(v);
        variantsByProduct.set(v.product_id, list);
      }

      const mergedProducts: Product[] = (prodRes.data ?? []).map((p) => ({
        ...p,
        price: Number(p.price),
        promo_price: p.promo_price !== null ? Number(p.promo_price) : null,
        variants: variantsByProduct.get(p.id) ?? [],
      }));

      setCategories(catRes.data ?? []);
      setProducts(mergedProducts);
      if (setRes.data) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...setRes.data,
        });
      }
    } catch {
      window.clearTimeout(timeoutId);
      setError('Não foi possível carregar o catálogo no momento.');
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return {
    categories,
    products,
    settings,
    loading,
    error,
    isDemoMode,
    reload: loadData,
    isSupabaseConfigured,
  };
}
