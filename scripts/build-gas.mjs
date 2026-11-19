// ─────────────────────────────────────────────────────────────────────────────
// scripts/build-gas.mjs — Preparador de Deploy para Google Apps Script
//
// 1. Lê dist-gas-tmp/index.html gerado pelo vite-plugin-singlefile
// 2. Copia para dist-gas/index.html
// 3. Copia gas/appsscript.json para dist-gas/appsscript.json
// 4. Copia arquivos .gs de gas/ para dist-gas/ (quando existirem nas etapas futuras)
// 5. Valida que o HTML resultante é 100% autocontido (sem links externos para .js/.css)
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = resolve(__dirname, '..');

const tmpDir = join(rootDir, 'dist-gas-tmp');
const distGasDir = join(rootDir, 'dist-gas');
const gasSrcDir = join(rootDir, 'gas');

console.log('🎸 [Kabum Stock] Iniciando preparação do bundle para Google Apps Script...');

// 1. Validar se o build temporário do Vite foi gerado
const tmpHtmlPath = join(tmpDir, 'index.html');
if (!existsSync(tmpHtmlPath)) {
  console.error('❌ [Erro] dist-gas-tmp/index.html não encontrado.');
  console.error('   Execute primeiro "npm run build" dentro do diretório frontend.');
  process.exit(1);
}

// 2. Garantir que dist-gas/ existe
if (!existsSync(distGasDir)) {
  mkdirSync(distGasDir, { recursive: true });
}

// 3. Ler e validar o HTML
const htmlContent = readFileSync(tmpHtmlPath, 'utf8');

// Validação de scripts externos não inlined
const externalScriptRegex = /<script\b[^>]*\bsrc=["'](?!\s*data:|\s*https?:\/\/)([^"']+)["'][^>]*>/gi;
const externalCssRegex = /<link\b[^>]*\bhref=["'](?!\s*data:|\s*https?:\/\/)([^"']+\.css)["'][^>]*>/gi;

let hasIssues = false;
let match;
while ((match = externalScriptRegex.exec(htmlContent)) !== null) {
  console.warn(`⚠️ [Aviso] Tag <script src="${match[1]}"> detectada! No Apps Script HTMLService, scripts devem ser inline.`);
  hasIssues = true;
}
while ((match = externalCssRegex.exec(htmlContent)) !== null) {
  console.warn(`⚠️ [Aviso] Tag <link href="${match[1]}"> detectada! No Apps Script HTMLService, estilos devem ser inline.`);
  hasIssues = true;
}

if (!hasIssues) {
  console.log('✅ Validação de integridade HTML: todos os scripts e estilos estão devidamente inlined.');
}

// 4. Gravar index.html em dist-gas/
const finalHtmlPath = join(distGasDir, 'index.html');
writeFileSync(finalHtmlPath, htmlContent, 'utf8');
console.log(`✅ Gerado: dist-gas/index.html (${(htmlContent.length / 1024).toFixed(1)} KB)`);

// 5. Copiar manifesto appsscript.json
const manifestSrc = join(gasSrcDir, 'appsscript.json');
const manifestDest = join(distGasDir, 'appsscript.json');
if (existsSync(manifestSrc)) {
  copyFileSync(manifestSrc, manifestDest);
  console.log('✅ Copiado: gas/appsscript.json -> dist-gas/appsscript.json');
} else {
  console.warn('⚠️ [Aviso] gas/appsscript.json não encontrado.');
}

// 6. Copiar arquivos .gs como .js para dist-gas/ (se houver algum)
if (existsSync(gasSrcDir)) {
  const gasFiles = readdirSync(gasSrcDir);
  let copiedCount = 0;
  for (const file of gasFiles) {
    if (file.endsWith('.gs') || (file.endsWith('.js') && file !== 'appsscript.json')) {
      const srcFile = join(gasSrcDir, file);
      // clasp aceita tanto .gs quanto .js em rootDir
      const destName = file.endsWith('.gs') ? file.replace(/\.gs$/, '.js') : file;
      const destFile = join(distGasDir, destName);
      copyFileSync(srcFile, destFile);
      copiedCount++;
    }
  }
  if (copiedCount > 0) {
    console.log(`✅ Copiados ${copiedCount} arquivo(s) de script do backend para dist-gas/`);
  } else {
    console.log('ℹ️ Nenhum arquivo .gs em gas/ (escopo respeitado: backend será implementado nas etapas futuras).');
  }
}

console.log('🎸 [Kabum Stock] Preparação concluída com sucesso! Diretório dist-gas/ pronto para o clasp.');
