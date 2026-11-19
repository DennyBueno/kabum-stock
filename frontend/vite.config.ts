import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'path';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    viteSingleFile(), // Inlina todo JS e CSS no HTML final — necessário para HTMLService
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    // Saída vai para dist-gas-tmp/; o script build-gas.mjs copia para dist-gas/
    outDir: '../dist-gas-tmp',
    emptyOutDir: true,
    // GAS V8 é compatível com esnext; minimiza a transpilação
    target: 'esnext',
    // Não gerar source maps no bundle de produção
    sourcemap: false,
    // Força inline de todos os assets (imagens, fontes) importados pelo código
    assetsInlineLimit: 10_000_000,
    // Não dividir CSS em arquivos separados
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        // Desativa code-splitting; necessário para arquivo HTML único
        manualChunks: undefined,
        inlineDynamicImports: true,
      },
    },
  },
  define: {
    // Usado pelos adaptadores para detectar ambiente GAS vs desenvolvimento local
    __IS_GAS__: mode === 'production',
  },
}));
