// ─────────────────────────────────────────────────────────────────────────────
// Configuração Centralizada da Empresa — Kabum Stock
// Protótipo acadêmico · Atividade Extensionista II (ADS)
// ─────────────────────────────────────────────────────────────────────────────

export interface CategoryPreset {
  nome: string;
  exige_tamanho: boolean;
  tamanhos_permitidos: string[];
}

export interface CompanyConfig {
  companyName: string;
  appName: string;
  version: string;
  theme: {
    bgBase: string;        // Grafite escuro (#111827)
    bgSurface: string;     // Superfície de cartões (#1f2937)
    bgElevated: string;    // Elementos elevados e campos (#374151)
    textPrimary: string;   // Texto principal (#f9fafb)
    textSecondary: string; // Texto secundário (#9ca3af)
    textMuted: string;     // Texto esmaecido (#6b7280)
    accent: string;        // Roxo institucional (#7c3aed)
    accentLight: string;   // Roxo claro (#a78bfa)
    accentHover: string;   // Roxo escuro (#6d28d9)
    warning: string;       // Amarelo atenção (#f59e0b)
    danger: string;        // Vermelho crítico (#ef4444)
    success: string;       // Verde sucesso (#10b981)
  };
  initialCategories: CategoryPreset[];
  defaults: {
    unit: string;
    minStock: number;
    currency: string;
  };
}

export const COMPANY_CONFIG: CompanyConfig = {
  companyName: 'Kabum Stock',
  appName: 'Gestão de Estoque',
  version: '1.0.1',
  theme: {
    bgBase: '#111827',
    bgSurface: '#1f2937',
    bgElevated: '#374151',
    textPrimary: '#f9fafb',
    textSecondary: '#9ca3af',
    textMuted: '#6b7280',
    accent: '#7c3aed',
    accentLight: '#a78bfa',
    accentHover: '#6d28d9',
    warning: '#f59e0b',
    danger: '#ef4444',
    success: '#10b981',
  },
  initialCategories: [
    {
      nome: 'Camisetas',
      exige_tamanho: true,
      tamanhos_permitidos: ['P', 'M', 'G', 'GG', 'XG'],
    },
    {
      nome: 'Vestuário geral',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
    {
      nome: 'Acessórios',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
    {
      nome: 'Cerveja',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
    {
      nome: 'Refrigerante',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
    {
      nome: 'Água',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
    {
      nome: 'Ingresso',
      exige_tamanho: false,
      tamanhos_permitidos: [],
    },
  ],
  defaults: {
    unit: 'unidade',
    minStock: 5,
    currency: 'BRL',
  },
};
