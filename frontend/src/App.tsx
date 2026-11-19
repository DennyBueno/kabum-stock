import { useState } from 'react';
import { COMPANY_CONFIG } from './config/company.config';
import type { AppPage } from './types';

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');

  const isGasEnvironment = typeof google !== 'undefined' && Boolean(google?.script?.run);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-base)',
        color: 'var(--color-text-primary)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header Principal */}
      <header
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderBottom: '1px solid var(--color-border)',
          padding: '1rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '1.75rem' }} role="img" aria-label="guitarra">
            🎸
          </span>
          <div>
            <h1
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--color-text-primary)',
                margin: 0,
              }}
            >
              {COMPANY_CONFIG.appName}
            </h1>
            <p
              style={{
                fontSize: '0.75rem',
                color: 'var(--color-text-secondary)',
                margin: 0,
              }}
            >
              {COMPANY_CONFIG.companyName} · v{COMPANY_CONFIG.version}
            </p>
          </div>
        </div>

        {/* Indicador de Ambiente */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem 0.75rem',
            borderRadius: '9999px',
            backgroundColor: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            fontSize: '0.75rem',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: isGasEnvironment ? 'var(--color-success)' : 'var(--color-warning)',
            }}
          />
          <span>
            {isGasEnvironment ? 'Google Apps Script' : 'Desenvolvimento Local'}
          </span>
        </div>
      </header>

      {/* Conteúdo Central — Etapa 1 */}
      <main
        style={{
          flex: 1,
          maxWidth: '900px',
          width: '100%',
          margin: '2rem auto',
          padding: '0 1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.5rem',
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: '2rem',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              backgroundColor: 'rgba(124, 58, 237, 0.15)',
              color: 'var(--color-accent-light)',
              padding: '0.25rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.8rem',
              fontWeight: 600,
              marginBottom: '1rem',
            }}
          >
            Etapa 1 Concluída · Estrutura e Configuração Base
          </div>

          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
            Estrutura do Projeto Inicializada com Sucesso
          </h2>

          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
            Este protótipo acadêmico (Atividade Extensionista II) está configurado com
            Vite 6, React 19, TypeScript estrito, tema grafite/roxo e empacotamento em
            arquivo único para o Google Apps Script.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
              marginTop: '1rem',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Navegação
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                Estado Local ({currentPage})
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Categorias Pré-configuradas
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                {COMPANY_CONFIG.initialCategories.length} categorias definidas
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Variação Camisetas
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                P, M, G, GG, XG
              </div>
            </div>
          </div>
        </div>

        {/* Simulação de Navegação por Estado Local (validação do conceito da Etapa 1) */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: '1.5rem 2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Teste de Alternância de Estado Local
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
              Página selecionada em memória: <code>{currentPage}</code>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {(['dashboard', 'products', 'movements', 'history', 'settings'] as AppPage[]).map(
              (page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor:
                      currentPage === page
                        ? 'var(--color-accent)'
                        : 'var(--color-bg-elevated)',
                    color: 'var(--color-text-primary)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    transition: 'background var(--transition-fast)',
                  }}
                >
                  {page}
                </button>
              )
            )}
          </div>
        </div>
      </main>

      {/* Rodapé */}
      <footer
        style={{
          borderTop: '1px solid var(--color-border)',
          padding: '1rem 2rem',
          textAlign: 'center',
          fontSize: '0.75rem',
          color: 'var(--color-text-muted)',
          backgroundColor: 'var(--color-bg-surface)',
        }}
      >
        Kabum Stock · Protótipo Acadêmico ADS · Atividade Extensionista II
      </footer>
    </div>
  );
}
