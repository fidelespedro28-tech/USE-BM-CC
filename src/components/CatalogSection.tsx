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
  onSelectProduct: (product: Product) => void;
}

export function CatalogSection({
  categories,
  products,
  loading,
  error,
  whatsappUrl,
  isSupabaseConfigured,
  onSelectProduct,
}: CatalogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'all' || p.category_id === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, searchTerm]);

  return (
    <section id="catalogo" className="section">
      <div className="container">
        <div className="section-head">
          <p className="section-head__eyebrow">Catálogo</p>
          <h2 className="section-head__title">Peças disponíveis na loja</h2>
          <p className="section-head__desc">
            Escolha os modelos, selecione tamanho e cor disponíveis e monte seu pedido para enviar no WhatsApp.
          </p>
        </div>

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
          <div className="state-surface">
            <h3>
              {isSupabaseConfigured
                ? 'Catálogo em atualização'
                : 'Catálogo aguardando conexão com o banco'}
            </h3>
            <p>
              {isSupabaseConfigured
                ? 'Ainda não há peças publicadas no painel administrativo. Fale com a USE BM no WhatsApp para consultar disponibilidade.'
                : 'As variáveis do Supabase ainda não foram configuradas neste ambiente. Você pode falar diretamente com a loja pelo WhatsApp.'}
            </p>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-brand">
              Consultar no WhatsApp
            </a>
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <>
            {(categories.length > 0 || products.length > 4) && (
              <div className="catalog-controls">
                {products.length > 4 && (
                  <label className="catalog-search" aria-label="Buscar peças">
                    <Search size={16} />
                    <input
                      type="search"
                      placeholder="Buscar por nome ou modelo..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </label>
                )}

                {categories.length > 0 && (
                  <div className="category-tabs" role="tablist" aria-label="Categorias">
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
            ) : (
              <div className="product-grid">
                {filteredProducts.map((product) => {
                  const totalStock = (product.variants ?? []).reduce((sum, v) => sum + v.stock, 0);
                  const displayPrice = product.promo_price ?? product.price;
                  return (
                    <article key={product.id} className="product-card">
                      <div className="product-card__media">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            loading="lazy"
                            width={400}
                            height={500}
                          />
                        ) : (
                          <div className="product-card__placeholder">Sem imagem</div>
                        )}
                      </div>

                      <div className="product-card__body">
                        <h3 className="product-card__title">{product.name}</h3>

                        <div className="product-card__prices">
                          <span className="product-card__price">{formatCurrency(displayPrice)}</span>
                          {product.promo_price !== null && product.promo_price < product.price && (
                            <span className="product-card__old-price">{formatCurrency(product.price)}</span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="product-card__cta"
                          onClick={() => onSelectProduct(product)}
                        >
                          {totalStock > 0 ? 'Escolher variação' : 'Ver detalhes'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
