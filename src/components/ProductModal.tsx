import { useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/format';
import type { Product, ProductVariant } from '../types/catalog';

interface ProductModalProps {
  product: Product;
  onClose: () => void;
}

export function ProductModal({ product, onClose }: ProductModalProps) {
  const { addItem } = useCart();
  const variants = product.variants ?? [];
  const isDemoProduct =
    product.slug.startsWith('demo-') || variants.some((v) => v.sku?.startsWith('DEMO-'));

  const firstAvailable = useMemo(
    () => variants.find((v) => v.stock > 0) ?? variants[0] ?? null,
    [variants]
  );

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(firstAvailable);
  const [quantity, setQuantity] = useState<number>(1);

  const unitPrice = product.promo_price ?? product.price;
  const maxStock = selectedVariant?.stock ?? 0;

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    setQuantity(1);
  };

  const handleAdd = () => {
    if (isDemoProduct || !selectedVariant || selectedVariant.stock <= 0) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      name: product.name,
      size: selectedVariant.size,
      color: selectedVariant.color,
      sku: selectedVariant.sku,
      unitPrice,
      imageUrl: product.image_url,
      quantity,
      maxStock: selectedVariant.stock,
    });
    onClose();
  };

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar detalhes">
          <X size={18} />
        </button>

        <div className="modal-card__media">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} width={450} height={560} />
          ) : (
            <div className="product-card__placeholder">Sem imagem</div>
          )}
        </div>

        <div className="modal-card__content">
          <div>
            {isDemoProduct && (
              <span className="product-card__demo-badge" style={{ marginBottom: 8 }}>
                DEMONSTRAÇÃO
              </span>
            )}
            <h2 style={{ margin: '0 0 8px', fontSize: '1.5rem' }}>{product.name}</h2>
            <div className="product-card__prices">
              <span className="product-card__price" style={{ fontSize: '1.3rem' }}>
                {formatCurrency(unitPrice)}
              </span>
              {product.promo_price !== null && product.promo_price < product.price && (
                <span className="product-card__old-price">{formatCurrency(product.price)}</span>
              )}
            </div>
          </div>

          {product.description && (
            <p style={{ margin: 0, color: 'var(--paper-muted)', fontSize: '0.94rem' }}>
              {product.description}
            </p>
          )}

          <div>
            <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
              Variações disponíveis
            </p>
            {variants.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--paper-subtle)' }}>
                Nenhuma variação cadastrada para esta peça no momento.
              </p>
            ) : (
              <div className="variant-grid">
                {variants.map((variant) => {
                  const label = [variant.size, variant.color].filter(Boolean).join(' · ') || 'Padrão';
                  const active = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!isDemoProduct && variant.stock <= 0}
                      className={`variant-pill ${active ? 'variant-pill--active' : ''}`}
                      onClick={() => handleSelectVariant(variant)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedVariant && (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
              {isDemoProduct
                ? 'Item de demonstração — disponível apenas para visualização do catálogo.'
                : selectedVariant.stock > 0
                  ? `${selectedVariant.stock} ${selectedVariant.stock === 1 ? 'unidade disponível' : 'unidades disponíveis'}`
                  : 'Variação esgotada'}
            </p>
          )}

          {!isDemoProduct && selectedVariant && maxStock > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 'auto' }}>
              <div className="qty-control" aria-label="Quantidade">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                >
                  <Minus size={15} />
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  aria-label="Aumentar quantidade"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button type="button" className="btn-brand" style={{ flex: 1 }} onClick={handleAdd}>
                Adicionar ao pedido
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
