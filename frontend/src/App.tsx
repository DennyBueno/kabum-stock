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

function AppContent() {
  const { currentPage, isLoading, initMessage, toast, hideToast, navigateTo } = useApp();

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

        {/* Placeholders das telas que serão detalhadas nas Etapas 7 e 8 */}
        {currentPage === 'products' && (
          <div style={{ padding: '2rem', maxWidth: 1200, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>📦 Módulo de Produtos</h2>
            <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Este módulo será refinado na Etapa 7 (listagem, filtros de busca, modal de cadastro com tamanhos).
            </p>
            <button
              onClick={() => navigateTo('dashboard')}
              style={{
                backgroundColor: 'var(--color-accent)',
                color: '#fff',
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Voltar ao Painel Geral
            </button>
          </div>
        )}

        {currentPage === 'movements' && (
          <div style={{ padding: '2rem', maxWidth: 1200, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🔄 Módulo de Movimentações</h2>
            <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Este módulo será refinado na Etapa 8 (registro de entradas, saídas e ajustes com validação de saldo).
            </p>
            <button
              onClick={() => navigateTo('dashboard')}
              style={{
                backgroundColor: 'var(--color-accent)',
                color: '#fff',
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Voltar ao Painel Geral
            </button>
          </div>
        )}

        {currentPage === 'history' && (
          <div style={{ padding: '2rem', maxWidth: 1200, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>📜 Histórico de Movimentações</h2>
            <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Listagem auditável completa de movimentações com filtros por período e tipo (Etapa 8).
            </p>
            <button
              onClick={() => navigateTo('dashboard')}
              style={{
                backgroundColor: 'var(--color-accent)',
                color: '#fff',
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Voltar ao Painel Geral
            </button>
          </div>
        )}

        {currentPage === 'settings' && (
          <div style={{ padding: '2rem', maxWidth: 1200, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>⚙️ Configurações & Infraestrutura</h2>
            <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Detalhes das ScriptProperties, ID da planilha Google Sheets e status do arquivo backup.json.
            </p>
            <button
              onClick={() => navigateTo('dashboard')}
              style={{
                backgroundColor: 'var(--color-accent)',
                color: '#fff',
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Voltar ao Painel Geral
            </button>
          </div>
        )}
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
