// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/App.tsx
// Ponto de entrada da interface React com AppProvider e navegação local.
// ─────────────────────────────────────────────────────────────────────────────

import { AppProvider, useApp } from './contexts/AppContext';
import { Header } from './components/Layout/Header';
import { Navigation } from './components/Layout/Navigation';
import { BackupWarning } from './components/Layout/BackupWarning';
import { Toast } from './components/ui/Toast';
import { LoadingPage } from './pages/LoadingPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { MovementsPage } from './pages/MovementsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

function AppContent() {
  const { currentPage, isLoading, initMessage, toast, hideToast } = useApp();

  if (isLoading && currentPage === 'loading') {
    return <LoadingPage message={initMessage} />;
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-base)',
      }}
    >
      <Header />
      <BackupWarning />
      <Navigation />

      <main style={{ flex: 1 }}>
        {currentPage === 'loading' && <LoadingPage message={initMessage} />}
        {currentPage === 'dashboard' && <DashboardPage />}
        {currentPage === 'products' && <ProductsPage />}
        {currentPage === 'movements' && <MovementsPage />}
        {currentPage === 'history' && <HistoryPage />}
        {currentPage === 'settings' && <SettingsPage />}
      </main>

      {/* Notificação Toast */}
      {toast && (
        <Toast
          message={toast.text}
          type={toast.type}
          onClose={hideToast}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
