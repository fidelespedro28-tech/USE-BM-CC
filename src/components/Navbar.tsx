import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/CartContext';

export function Navbar({ storeName }: { storeName: string }) {
  const { totalCount, openCart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className="navbar">
        <div className="container navbar__inner">
          <a href="#topo" className="navbar__brand" aria-label={storeName}>
            <img src="/logo-use-bm.jpg" alt={storeName} className="navbar__logo" width={34} height={34} />
            <span>{storeName}</span>
          </a>

          <nav className="navbar__links" aria-label="Navegação principal">
            <a href="#catalogo">Catálogo</a>
            <a href="#envio">Envio</a>
            <a href="#duvidas">Dúvidas</a>
          </nav>

          <div className="navbar__actions">
            <button
              type="button"
              className="navbar__cart-btn"
              onClick={openCart}
              aria-label={`Abrir pedido com ${totalCount} itens`}
            >
              <ShoppingBag size={16} />
              <span>Pedido ({totalCount})</span>
            </button>

            <button
              type="button"
              className="navbar__menu-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="mobile-menu__close"
            onClick={() => setMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={20} />
          </button>
          <a href="#catalogo" onClick={() => setMenuOpen(false)}>
            Catálogo
          </a>
          <a href="#envio" onClick={() => setMenuOpen(false)}>
            Envio
          </a>
          <a href="#duvidas" onClick={() => setMenuOpen(false)}>
            Dúvidas
          </a>
          <button
            type="button"
            className="btn-brand"
            onClick={() => {
              setMenuOpen(false);
              openCart();
            }}
          >
            Ver pedido ({totalCount})
          </button>
        </div>
      )}
    </>
  );
}
