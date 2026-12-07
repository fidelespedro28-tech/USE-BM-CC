import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/produtos', label: 'Produtos & Categorias', icon: Package, end: false },
  { to: '/admin/estoque', label: 'Estoque por Variante', icon: Boxes, end: false },
  { to: '/admin/vendas', label: 'Consultas & Vendas', icon: ShoppingBag, end: false },
  { to: '/admin/financeiro', label: 'Financeiro', icon: Wallet, end: false },
  { to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3, end: false },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings, end: false },
];

export function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="adm-shell">
      <div className="adm-mobile-bar">
        <button
          type="button"
          className="btn-ghost"
          style={{ minHeight: 40, padding: '0 12px' }}
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir menu administrativo"
        >
          <Menu size={18} />
          <span>Menu</span>
        </button>
        <strong className="adm-brand-text">USE BM · ADMIN</strong>
        <Link to="/" className="btn-ghost" style={{ minHeight: 40, padding: '0 12px' }}>
          Loja
        </Link>
      </div>

      {sidebarOpen && (
        <div
          className="adm-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`adm-sidebar ${sidebarOpen ? 'adm-sidebar--open' : ''}`} aria-label="Menu do painel">
        <div className="adm-sidebar__head">
          <Link to="/admin" className="adm-brand" onClick={() => setSidebarOpen(false)}>
            <img src="/logo-use-bm.jpg" alt="USE BM" width={36} height={36} />
            <div>
              <strong>USE BM</strong>
              <span>Gestão Moda Masculina</span>
            </div>
          </Link>
          <button
            type="button"
            className="adm-sidebar__close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="adm-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `adm-nav__item ${isActive ? 'adm-nav__item--active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="adm-sidebar__foot">
          <div className="adm-user-chip">
            <span>Administrador</span>
            <strong title={user?.email ?? ''}>{user?.email}</strong>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            <Link to="/" className="btn-ghost" style={{ justifyContent: 'center', minHeight: 40 }}>
              <ExternalLink size={15} />
              <span>Ver catálogo público</span>
            </Link>
            <button
              type="button"
              className="btn-ghost"
              style={{ justifyContent: 'center', minHeight: 40 }}
              onClick={() => void signOut()}
            >
              <LogOut size={15} />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-page-head">
          <div>
            <h1 className="adm-page-title">{title}</h1>
            {subtitle && <p className="adm-page-sub">{subtitle}</p>}
          </div>
          {actions && <div className="adm-page-actions">{actions}</div>}
        </header>

        <div className="adm-content">{children}</div>
      </main>
    </div>
  );
}
