import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('[Kabum Stock] Elemento #root não encontrado no DOM.');
}

createRoot(rootElement).render(
  <StrictMode>
    {/*
      Navegação por estado local (AppPage):
      Sem bibliotecas de roteamento externas (sem React Router / MemoryRouter),
      garantindo bundle leve e compatibilidade total com o iframe sandbox do Apps Script.
    */}
    <App />
  </StrictMode>
);
