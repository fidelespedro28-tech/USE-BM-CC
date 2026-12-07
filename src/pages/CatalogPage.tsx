import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CatalogSection } from '../components/CatalogSection';
import { FaqAndFooter } from '../components/FaqAndFooter';
import { Hero } from '../components/Hero';
import { Navbar } from '../components/Navbar';
import { WhatsAppFloat } from '../components/WhatsAppFloat';
import { useCart } from '../context/CartContext';
import { useStoreData } from '../hooks/useStoreData';
import type { Product } from '../types/catalog';

const ProductModal = lazy(() =>
  import('../components/ProductModal').then((m) => ({ default: m.ProductModal }))
);
const CartDrawer = lazy(() =>
  import('../components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);

gsap.registerPlugin(ScrollTrigger);

export function CatalogPage() {
  const { categories, products, settings, loading, error, isDemoMode, isSupabaseConfigured } = useStoreData();
  const { isOpen: isCartOpen } = useCart();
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
          y: 16,
          opacity: 0,
          duration: 0.55,
          stagger: 0.07,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });

        gsap.utils.toArray<HTMLElement>('.section-head').forEach((head) => {
          gsap.from(head, {
            y: 14,
            opacity: 0,
            duration: 0.5,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: head,
              start: 'top 90%',
              once: true,
            },
          });
        });

        gsap.utils.toArray<HTMLElement>('.category-group, .faq-item').forEach((block) => {
          gsap.from(block, {
            y: 16,
            opacity: 0,
            duration: 0.48,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: block,
              start: 'top 92%',
              once: true,
            },
          });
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
        <Suspense fallback={null}>
          <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
        </Suspense>
      )}

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer settings={settings} />
        </Suspense>
      )}

      <WhatsAppFloat whatsappUrl={settings.whatsapp_url} />
    </div>
  );
}
