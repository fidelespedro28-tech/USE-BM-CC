import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CartDrawer } from '../components/CartDrawer';
import { CatalogSection } from '../components/CatalogSection';
import { FaqAndFooter } from '../components/FaqAndFooter';
import { Hero } from '../components/Hero';
import { Navbar } from '../components/Navbar';
import { ProductModal } from '../components/ProductModal';
import { WhatsAppFloat } from '../components/WhatsAppFloat';
import { useStoreData } from '../hooks/useStoreData';
import type { Product } from '../types/catalog';

gsap.registerPlugin(ScrollTrigger);

export function CatalogPage() {
  const { categories, products, settings, loading, error, isDemoMode, isSupabaseConfigured } = useStoreData();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced || !rootRef.current) return;

      const ctx = gsap.context(() => {
        gsap.from('.hero__stack > *', {
          y: 18,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });

        const isDesktop =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(min-width: 768px)').matches;

        if (isDesktop) {
          const stackCards = gsap.utils.toArray<HTMLElement>('.step-stack-card');
          stackCards.forEach((card, index) => {
            const nextCard = stackCards[index + 1];
            if (!nextCard) return;

            gsap.fromTo(
              card,
              { scale: 1, opacity: 1 },
              {
                scale: 0.95 + index * 0.02,
                opacity: 0.84,
                ease: 'none',
                scrollTrigger: {
                  trigger: nextCard,
                  start: 'top 78%',
                  end: 'top 24%',
                  scrub: true,
                  invalidateOnRefresh: true,
                },
              }
            );
          });
        }
      }, rootRef);

      return () => ctx.revert();
    } catch {
      // Mantém o conteúdo visível caso a animação falhe
    }
  }, []);

  return (
    <div ref={rootRef} className="field">
      <Navbar storeName={settings.store_name} whatsappUrl={settings.whatsapp_url} />
      <main>
        <Hero whatsappUrl={settings.whatsapp_url} />
        <CatalogSection
          categories={categories}
          products={products}
          loading={loading}
          error={error}
          whatsappUrl={settings.whatsapp_url}
          isSupabaseConfigured={isSupabaseConfigured}
          isDemoMode={isDemoMode}
          onSelectProduct={setSelectedProduct}
        />
        <FaqAndFooter settings={settings} />
      </main>

      {selectedProduct && (
        <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}

      <CartDrawer settings={settings} />
      <WhatsAppFloat whatsappUrl={settings.whatsapp_url} />
    </div>
  );
}
