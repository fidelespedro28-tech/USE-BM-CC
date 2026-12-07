import { Component, Suspense, lazy, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CatalogPage } from './pages/CatalogPage';

const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProductsPage = lazy(() => import('./pages/admin/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const ProductFormPage = lazy(() =>
  import('./pages/admin/ProductFormPage').then((m) => ({ default: m.ProductFormPage }))
);
const StockPage = lazy(() => import('./pages/admin/StockPage').then((m) => ({ default: m.StockPage })));
const SalesPage = lazy(() => import('./pages/admin/SalesPage').then((m) => ({ default: m.SalesPage })));
const FinancePage = lazy(() => import('./pages/admin/FinancePage').then((m) => ({ default: m.FinancePage })));
const ReportsPage = lazy(() => import('./pages/admin/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function RouteFallback() {
  return (
    <div className="admin-shell">
      <div className="container" style={{ paddingTop: 48, color: 'var(--paper-muted)' }}>
        Carregando...
      </div>
    </div>
  );
}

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
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<CatalogPage />} />
                <Route path="/login" element={<Navigate to="/admin/login" replace />} />
                <Route path="/admin/login" element={<LoginPage />} />

                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/produtos"
                  element={
                    <ProtectedRoute requireAdmin>
                      <ProductsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/produtos/novo"
                  element={
                    <ProtectedRoute requireAdmin>
                      <ProductFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/produtos/:id"
                  element={
                    <ProtectedRoute requireAdmin>
                      <ProductFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/estoque"
                  element={
                    <ProtectedRoute requireAdmin>
                      <StockPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/vendas"
                  element={
                    <ProtectedRoute requireAdmin>
                      <SalesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/financeiro"
                  element={
                    <ProtectedRoute requireAdmin>
                      <FinancePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/relatorios"
                  element={
                    <ProtectedRoute requireAdmin>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/configuracoes"
                  element={
                    <ProtectedRoute requireAdmin>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
export default App;
