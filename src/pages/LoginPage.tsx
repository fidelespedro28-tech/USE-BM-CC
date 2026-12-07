import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { session, loading, isSupabaseConfigured, signIn } = useAuth();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/admin';

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-shell">
        <div className="container" style={{ maxWidth: 520, paddingTop: 56 }}>
          <div className="admin-panel">
            <h1 style={{ marginTop: 0 }}>Login · USE BM</h1>
            <p style={{ color: 'var(--paper-muted)' }}>
              Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> para habilitar o login
              administrativo.
            </p>
            <Link to="/" className="btn-ghost">
              Voltar ao catálogo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!loading && session) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signIn(username.trim(), password);
    if (res.error) setError(res.error);
    setSubmitting(false);
  };

  return (
    <div className="admin-shell">
      <div className="container" style={{ maxWidth: 440, paddingTop: 56 }}>
        <div className="admin-panel">
          <h1 style={{ margin: '0 0 8px', fontSize: '1.5rem' }}>Acesso Administrativo · USE BM</h1>
          <p style={{ margin: '0 0 20px', color: 'var(--paper-muted)', fontSize: '0.9rem' }}>
            Entre com o usuário e a senha do painel administrativo.
          </p>

          {error && (
            <p
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid #ef4444',
                fontSize: '0.88rem',
              }}
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            <div className="field-group">
              <label htmlFor="login-username">Usuário</label>
              <input
                id="login-username"
                type="text"
                required
                autoComplete="username"
                className="field-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="login-password">Senha</label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                className="field-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-brand" disabled={submitting}>
              {submitting ? 'Entrando...' : 'Entrar no painel'}
            </button>

            <Link to="/" className="btn-ghost" style={{ justifyContent: 'center' }}>
              Voltar ao catálogo
            </Link>
          </form>
        </div>
      </div>
    </div>
  );
}
