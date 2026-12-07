import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { formatCurrency } from '../lib/format';
import type { Category, Product } from '../types/catalog';

interface CatalogSectionProps {
  categories: Category[];
  products: Product[];
  loading: boolean;
  error: string | null;
  whatsappUrl: string;
  isSupabaseConfigured: boolean;
  isDemoMode?: boolean;
  onSelectProduct: (product: Product) => void;
}

export function CatalogSection({
  categories,
  products,
  loading,
  error,
  whatsappUrl,
  isDemoMode = false,
  onSelectProduct,
}: CatalogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const railRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'all' || p.category_id === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, searchTerm]);

  const scrollRail = (groupId: string, direction: -1 | 1) => {
    const rail = railRefs.current[groupId];
    if (!rail) return;
    const step = Math.max(240, Math.floor(rail.clientWidth * 0.72));
    rail.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const renderEmptySlot = (slotKey: string) => (
    <article key={slotKey} className="product-card product-card--empty product-rail__card">
      <div className="product-card__media product-card__media--empty">
        <div className="product-card__placeholder">
          <span>USE BM</span>
        </div>
      </div>
      <div className="product-card__body">
        <span className="product-card__cat">Espaço reservado</span>
        <h3 className="product-card__title" style={{ color: 'var(--paper-muted)' }}>
          Aguardando cadastro
        </h3>
      </div>
    </article>
  );

  const renderProductCard = (product: Product) => {
    const variants = product.variants ?? [];
    const isDemoProduct =
      product.slug.startsWith('demo-') || variants.some((v) => v.sku?.startsWith('DEMO-'));
    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const displayPrice = product.promo_price ?? product.price;
    const categoryLabel = product.category_id ? categoryMap.get(product.category_id) : undefined;
    const availableSizes = Array.from(
      new Set(
        variants
          .filter((v) => (isDemoProduct ? Boolean(v.size) : v.stock > 0 && v.size))
          .map((v) => v.size)
      )
    );

    return (
      <article key={product.id} className="product-card product-rail__card">
        <div className="product-card__media" onClick={() => onSelectProduct(product)}>
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              width={400}
              height={500}
            />
          ) : (
            <div className="product-card__placeholder">
              <span>USE BM</span>
            </div>
          )}
        </div>

        <div className="product-card__body">
          {isDemoProduct ? (
            <span className="product-card__demo-badge">DEMONSTRAÇÃO</span>
          ) : (
            categoryLabel && <span className="product-card__cat">{categoryLabel}</span>
          )}
          <h3 className="product-card__title">{product.name}</h3>

          <div className="product-card__prices">
            <span className="product-card__price">{formatCurrency(displayPrice)}</span>
            {product.promo_price !== null && product.promo_price < product.price && (
              <span className="product-card__old-price">{formatCurrency(product.price)}</span>
            )}
          </div>

          {availableSizes.length > 0 && (
            <div className="product-card__sizes" aria-label="Tamanhos disponíveis">
              {availableSizes.map((size) => (
                <span key={size} className="product-card__size-chip">
                  {size}
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            className="product-card__cta"
            onClick={() => onSelectProduct(product)}
          >
            {isDemoProduct
              ? 'Ver demonstração'
              : totalStock > 0
                ? 'Selecionar tamanho'
                : 'Ver detalhes'}
          </button>
        </div>
      </article>
    );
  };

  const sectionsToRender = useMemo(() => {
    const visibleCategories =
      selectedCategory === 'all'
        ? categories
        : categories.filter((c) => c.id === selectedCategory);

    const groups: { id: string; name: string; items: Product[] }[] = visibleCategories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      items: filteredProducts.filter((p) => p.category_id === cat.id),
    }));

    if (selectedCategory === 'all') {
      const uncategorized = filteredProducts.filter(
        (p) => !p.category_id || !categoryMap.has(p.category_id)
      );
      if (uncategorized.length > 0) {
        groups.push({ id: 'outros', name: 'Outras peças', items: uncategorized });
      }
    }

    return groups;
  }, [categories, selectedCategory, filteredProducts, categoryMap]);

  return (
    <section id="catalogo" className="section section--catalog">
      <div className="container">
        <div className="section-head">
          <p className="section-head__eyebrow">Catálogo</p>
          <h2 className="section-head__title">Curadoria USE BM</h2>
          <p className="section-head__desc">
            Explore a seleção da USE BM e descubra peças que acompanham o seu jeito de vestir.
          </p>
        </div>

        {isDemoMode && (
          <div className="demo-banner" role="status">
            <strong>MODO DEMONSTRAÇÃO (DESENVOLVIMENTO)</strong> — Produtos e valores abaixo são apenas para teste de
            layout e não aparecem na versão publicada.
          </div>
        )}

        {loading && (
          <div className="state-surface">
            <h3>Carregando catálogo...</h3>
            <p>Buscando categorias e peças atualizadas.</p>
          </div>
        )}

        {!loading && error && (
          <div className="state-surface">
            <h3>Catálogo temporariamente indisponível</h3>
            <p>{error}</p>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-brand">
              Falar no WhatsApp
            </a>
          </div>
        )}

        {!loading && !error && (
          <>
            {(categories.length > 0 || products.length > 3) && (
              <div className="catalog-controls">
                {products.length > 3 && (
                  <label className="catalog-search" aria-label="Buscar peças">
                    <Search size={16} />
                    <input
                      type="search"
                      placeholder="Buscar por peça ou modelo..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </label>
                )}

                {categories.length > 0 && (
                  <div className="category-rail" role="tablist" aria-label="Categorias">
                    <button
                      type="button"
                      className={`category-tab ${selectedCategory === 'all' ? 'category-tab--active' : ''}`}
                      onClick={() => setSelectedCategory('all')}
                    >
                      Todas
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`category-tab ${selectedCategory === cat.id ? 'category-tab--active' : ''}`}
                        onClick={() => setSelectedCategory(cat.id)}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {sectionsToRender.length > 0 ? (
              <div className="category-groups">
                {sectionsToRender.map((group) => (
                  <section key={group.id} className="category-group" aria-label={group.name}>
                    <div className="category-group__head">
                      <div>
                        <h3 className="category-group__title">{group.name}</h3>
                        {group.items.length > 0 && (
                          <span className="category-group__count">
                            {group.items.length} {group.items.length === 1 ? 'peça' : 'peças'}
                          </span>
                        )}
                      </div>

                      <div className="rail-controls">
                        <button
                          type="button"
                          className="rail-btn"
                          onClick={() => scrollRail(group.id, -1)}
                          aria-label={`Rolar ${group.name} para a esquerda`}
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          className="rail-btn"
                          onClick={() => scrollRail(group.id, 1)}
                          aria-label={`Rolar ${group.name} para a direita`}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={(el) => {
                        railRefs.current[group.id] = el;
                      }}
                      className="product-rail"
                      tabIndex={0}
                      aria-label={`Lista horizontal de ${group.name}`}
                    >
                      {group.items.length > 0
                        ? group.items.map(renderProductCard)
                        : renderEmptySlot(`slot-${group.id}-1`)}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="product-rail" tabIndex={0} aria-label="Vitrine de peças">
                {renderEmptySlot('slot-default-1')}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
