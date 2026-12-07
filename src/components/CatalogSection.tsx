import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
  isSupabaseConfigured,
  isDemoMode = false,
  onSelectProduct,
}: CatalogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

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

  const groupedByCategory = useMemo(() => {
    if (selectedCategory !== 'all' || searchTerm.trim() !== '' || categories.length === 0) {
      return null;
    }

    const groups: { id: string; name: string; items: Product[] }[] = [];
    for (const cat of categories) {
      const items = filteredProducts.filter((p) => p.category_id === cat.id);
      if (items.length > 0) {
        groups.push({ id: cat.id, name: cat.name, items });
      }
    }

    const uncategorized = filteredProducts.filter(
      (p) => !p.category_id || !categoryMap.has(p.category_id)
    );
    if (uncategorized.length > 0) {
      groups.push({ id: 'outros', name: 'Outras peças', items: uncategorized });
    }

    return groups;
  }, [selectedCategory, searchTerm, categories, filteredProducts, categoryMap]);

  const renderProductCard = (product: Product) => {
    const variants = product.variants ?? [];
    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const displayPrice = product.promo_price ?? product.price;
    const categoryLabel = product.category_id ? categoryMap.get(product.category_id) : undefined;
    const availableSizes = Array.from(
      new Set(variants.filter((v) => v.stock > 0 && v.size).map((v) => v.size))
    );

    return (
      <article key={product.id} className="product-card">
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
          {categoryLabel && <span className="product-card__cat">{categoryLabel}</span>}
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
            {totalStock > 0 ? 'Selecionar tamanho' : 'Ver detalhes'}
          </button>
        </div>
      </article>
    );
  };

  const renderEmptySlot = (slotKey: string) => (
    <article key={slotKey} className="product-card product-card--empty">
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
        <p className="product-card__empty-note">Peça disponível assim que publicada no painel.</p>
      </div>
    </article>
  );

  return (
    <section id="catalogo" className="section section--catalog">
      <div className="container">
        <div className="section-head">
          <p className="section-head__eyebrow">Curadoria USE BM</p>
          <h2 className="section-head__title">Peças disponíveis no catálogo</h2>
          <p className="section-head__desc">
            Selecione o modelo, confira os tamanhos disponíveis e monte seu pedido para atendimento direto no WhatsApp.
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
            <p>Buscando peças e variações atualizadas.</p>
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

        {!loading && !error && products.length === 0 && (
          <div style={{ display: 'grid', gap: 28 }}>
            <div className="empty-status-line" role="status">
              <span>
                {isSupabaseConfigured
                  ? 'Catálogo em atualização — nenhuma peça publicada no momento.'
                  : 'Catálogo aguardando conexão — exibindo estrutura de vitrine.'}
              </span>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="empty-status-link">
                Consultar no WhatsApp
              </a>
            </div>

            {categories.length > 0 ? (
              <div className="category-groups">
                {categories.slice(0, 3).map((cat) => (
                  <div key={cat.id} className="category-group">
                    <div className="category-group__head">
                      <h3 className="category-group__title">{cat.name}</h3>
                      <span className="category-group__count">Em atualização</span>
                    </div>
                    <div className="product-grid">
                      {renderEmptySlot(`slot-${cat.id}-1`)}
                      {renderEmptySlot(`slot-${cat.id}-2`)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="product-grid">
                {[1, 2, 3, 4].map((idx) => renderEmptySlot(`slot-empty-${idx}`))}
              </div>
            )}
          </div>
        )}

        {!loading && !error && products.length > 0 && (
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
                      Todas ({products.length})
                    </button>
                    {categories.map((cat) => {
                      const count = products.filter((p) => p.category_id === cat.id).length;
                      if (count === 0) return null;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`category-tab ${selectedCategory === cat.id ? 'category-tab--active' : ''}`}
                          onClick={() => setSelectedCategory(cat.id)}
                        >
                          {cat.name} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="state-surface">
                <h3>Nenhuma peça encontrada</h3>
                <p>Tente outro termo ou limpe os filtros para ver as peças disponíveis.</p>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchTerm('');
                  }}
                >
                  Mostrar todas as peças
                </button>
              </div>
            ) : groupedByCategory ? (
              <div className="category-groups">
                {groupedByCategory.map((group) => (
                  <div key={group.id} className="category-group">
                    <div className="category-group__head">
                      <h3 className="category-group__title">{group.name}</h3>
                      <span className="category-group__count">
                        {group.items.length} {group.items.length === 1 ? 'peça' : 'peças'}
                      </span>
                    </div>
                    <div className="product-grid">{group.items.map(renderProductCard)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="product-grid">{filteredProducts.map(renderProductCard)}</div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
