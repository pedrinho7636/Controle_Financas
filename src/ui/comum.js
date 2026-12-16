// Peças de interface compartilhadas: diálogos, avisos e ícones.

import { escaparHtml } from '../texto.js';

export const e = escaparHtml;

// Abre um <dialog> com o HTML dado. Botões com data-valor fecham e resolvem a promessa
// com esse valor. Retorna { dialogo, resposta }.
export function abrirDialogo(html, aoAbrir) {
  const d = document.createElement('dialog');
  d.innerHTML = html;
  document.body.append(d);
  const resposta = new Promise((ok) => {
    d.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-valor]');
      if (b) { ev.preventDefault(); d.close(b.dataset.valor); }
    });
    d.addEventListener('close', () => { ok(d.returnValue || 'cancelar'); d.remove(); });
  });
  d.showModal();
  aoAbrir?.(d);
  return { dialogo: d, resposta };
}

export async function confirmar(titulo, texto, rotuloSim = 'Confirmar', perigo = false) {
  const { resposta } = abrirDialogo(`<h2>${e(titulo)}</h2><p>${e(texto)}</p>
    <div class="linha-botoes"><button class="btn sec" data-valor="nao">Cancelar</button>
    <button class="btn ${perigo ? 'perigo' : ''}" data-valor="sim">${e(rotuloSim)}</button></div>`);
  return (await resposta) === 'sim';
}

export function avisar(titulo, texto) {
  return abrirDialogo(`<h2>${e(titulo)}</h2><p>${e(texto)}</p><button class="btn bloco" data-valor="ok">OK</button>`).resposta;
}

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const ICONES = {
  mes: svg('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
  categorias: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  lancamentos: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  metas: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  exportar: svg('<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  ajustes: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
};

export function classeTrilho(pct, aviso = 80) {
  return pct >= 100 ? 'trilho estouro' : pct >= aviso ? 'trilho aviso' : 'trilho';
}

export function opcoesCategorias(categorias, selecionada) {
  return categorias.map((c) => `<option ${c.nome === selecionada ? 'selected' : ''}>${e(c.nome)}</option>`).join('');
}
