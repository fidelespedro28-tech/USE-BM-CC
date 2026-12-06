import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/CartContext';

interface NavbarProps {
  storeName: string;
  whatsappUrl: string;
}

export function Navbar({ storeName, whatsappUrl }: NavbarProps) {
  const { totalCount, openCart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <a className="skip-link" href="#catalogo">
        Pular para o catálogo
      </a>

      <header className="nav-shell">
        <nav className="nav-pill" aria-label="Navegação principal">
          <a href="#topo" className="navbar__brand" aria-label={`${storeName} — Início`}>
            <img src="/logo-use-bm.jpg" alt={storeName} className="navbar__logo" width={34} height={34} />
            <span>{storeName}</span>
          </a>

          <div className="navbar__links">
            <a href="#catalogo">Catálogo</a>
            <a href="#como-funciona">Como funciona</a>
            <a href="#duvidas">Dúvidas</a>
            <a href="#contato">Contato</a>
          </div>

          <div className="navbar__actions">
            <button
              type="button"
              className="navbar__cart-btn"
              onClick={openCart}
              aria-label={`Abrir pedido com ${totalCount} itens`}
            >
              <ShoppingBag size={16} />
              <span className="navbar__cart-label">Pedido</span>
              <span className="navbar__cart-count">{totalCount}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="navbar__wa-btn"
            >
              WhatsApp
            </a>

            <button
              type="button"
              className="navbar__menu-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu-panel"
            >
              <Menu size={18} />
            </button>
          </div>
        </nav>
      </header>

      {menuOpen && (
        <div
          id="mobile-menu-panel"
          className="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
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
          <a href="#como-funciona" onClick={() => setMenuOpen(false)}>
            Como funciona
          </a>
          <a href="#duvidas" onClick={() => setMenuOpen(false)}>
            Dúvidas
          </a>
          <a href="#contato" onClick={() => setMenuOpen(false)}>
            Contato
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
