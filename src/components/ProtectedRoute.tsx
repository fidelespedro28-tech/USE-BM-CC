import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { session, user, isAdmin, loading, isSupabaseConfigured, signOut } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-shell">
        <div className="container" style={{ maxWidth: 560, paddingTop: 48 }}>
          <div className="admin-panel">
            <h1 style={{ marginTop: 0 }}>Painel USE BM</h1>
            <p style={{ color: 'var(--paper-muted)' }}>
              Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> no ambiente para
              habilitar a autenticação e as rotas protegidas.
            </p>
            <Link to="/" className="btn-ghost">
              Voltar ao catálogo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="admin-shell">
        <div className="container" style={{ paddingTop: 48 }}>
          Verificando sessão...
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="admin-shell">
        <div className="container" style={{ maxWidth: 480, paddingTop: 56 }}>
          <div className="admin-panel" style={{ display: 'grid', gap: 14 }}>
            <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Acesso administrativo não autorizado</h1>
            <p style={{ margin: 0, color: 'var(--paper-muted)', fontSize: '0.92rem' }}>
              A conta <strong>{(user?.user_metadata?.username as string | undefined) || 'atual'}</strong> está autenticada,
              mas não consta como administradora em <code>public.admin_users</code>.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-brand" onClick={() => void signOut()}>
                Sair
              </button>
              <Link to="/" className="btn-ghost">
                Voltar ao catálogo
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
