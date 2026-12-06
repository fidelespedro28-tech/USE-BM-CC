import { Component, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { AdminPage } from './pages/AdminPage';
import { CatalogPage } from './pages/CatalogPage';
import { LoginPage } from './pages/LoginPage';

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="field" style={{ display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
          <div className="state-surface">
            <h1 style={{ marginTop: 0 }}>USE BM</h1>
            <p>Não foi possível exibir esta tela no momento. Recarregue a página ou fale direto pelo WhatsApp.</p>
            <a
              href="https://wa.me/message/LNL7WWL6C3G3I1"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-brand"
            >
              Falar no WhatsApp
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<CatalogPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
export default App;
