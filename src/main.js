// Ponto de entrada: carrega os dados do aparelho e monta as abas.

import './estilo.css';
import { estado, carregar, salvarConfig, salvarLancamentos, reaplicarRegras, garantirCategoria } from './estado.js';
import { ICONES } from './ui/comum.js';
import * as T from './ui/telas.js';
import { gerarDemo, regrasDemo } from './demo.js';
import { REGRAS_PADRAO, aplicarRegras } from './categorias.js';
import { normalizarMetas } from './metas.js';
import { ABAS_INFO, abasVisiveis, aplicarAparencia, normalizarAjustes } from './personalizar.js';

const TELAS = {
  mes: [T.telaMes],
  categorias: [T.telaCategorias, T.depoisCategorias],
  lancamentos: [T.telaLancamentos],
  metas: [T.telaMetas],
  exportar: [T.telaExportar],
  ajustes: [T.telaAjustes],
};
const ABAS = ABAS_INFO.map(([id, nome]) => [id, nome, ...TELAS[id]]);

const app = document.querySelector('#app');
app.innerHTML = '<main id="tela"></main><nav class="abas"></nav>';
const tela = document.querySelector('#tela');
const nav = document.querySelector('nav.abas');

// A barra de baixo mostra só as abas que a pessoa deixou visíveis.
function montarNav() {
  nav.innerHTML = abasVisiveis(ABAS, estado.ajustes).map(([id, nome]) => `<a href="#${id}" data-aba="${id}">${ICONES[id]}<span>${nome}</span></a>`).join('');
}

// Uma aba escondida ainda abre por link (ex.: o aviso de repasse leva a Lançamentos).
function abaAtual() {
  const id = location.hash.slice(1) || estado.ajustes.abaInicial;
  return ABAS.find((a) => a[0] === id) || ABAS[0];
}

function desenhar({ manterRolagem = false } = {}) {
  const [id, , render, depois] = abaAtual();
  const y = window.scrollY;
  const demo = estado.demo ? '<div class="demo-banner">Modo demonstração: todos os dados são fictícios.</div>' : '';
  tela.innerHTML = demo + render();
  depois?.();
  for (const a of document.querySelectorAll('nav.abas a')) a.classList.toggle('ativa', a.dataset.aba === id);
  if (manterRolagem) window.scrollTo(0, y);
}
const redesenhar = () => desenhar({ manterRolagem: true });
function atualizarTudo() {
  aplicarAparencia(estado.ajustes);
  montarNav();
  redesenhar();
}

window.addEventListener('hashchange', () => { desenhar(); window.scrollTo(0, 0); });

tela.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-acao]');
  if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
  const acao = el.dataset.acao;
  if (acao === 'importar') return T.importarExtrato(redesenhar);
  if (acao === 'backup') return T.exportarBackup(redesenhar);
  if (acao === 'restaurar') return T.importarBackup(atualizarTudo);
  if (acao === 'periodo-ant' || acao === 'periodo-prox') {
    const sel = tela.querySelector('select[data-acao=periodo]');
    const i = sel.selectedIndex + (acao === 'periodo-ant' ? -1 : 1);
    if (i >= 0 && i < sel.options.length) { T.ui.periodoId = sel.options[i].value; redesenhar(); }
    return;
  }
  if (acao === 'editar') { if (await T.editarLancamento(el.dataset.chave)) redesenhar(); return; }
  if (acao === 'confirmar-par' || acao === 'recusar-par') { await T.confirmarPar(el.dataset.par, acao === 'confirmar-par'); return redesenhar(); }
  if (acao === 'export-ver') return T.verExportacao();
  if (acao === 'export-enviar') return T.enviarExportacao();
  if (acao === 'regra-nova') { if (await T.editarRegra(null)) redesenhar(); return; }
  if (acao === 'regra-editar') { if (await T.editarRegra(Number(el.dataset.i))) redesenhar(); return; }
  if (acao === 'regra-subir' || acao === 'regra-descer') { if (await T.moverRegra(Number(el.dataset.i), acao === 'regra-subir' ? -1 : 1)) redesenhar(); return; }
  if (acao === 'meta-nova') { if (await T.editarMeta(null)) redesenhar(); return; }
  if (acao === 'meta-editar') { if (await T.editarMeta(el.dataset.id)) redesenhar(); return; }
  if (acao === 'add-regra') {
    const palavra = tela.querySelector('[data-nova-palavra]').value.trim();
    const categoria = tela.querySelector('[data-nova-cat]').value;
    if (!palavra) return;
    estado.regras.unshift({ palavra, categoria });
    await salvarConfig(); await reaplicarRegras(); return redesenhar();
  }
  if (acao === 'del-regra') {
    estado.regras.splice(Number(el.dataset.i), 1);
    await salvarConfig(); await reaplicarRegras(); return redesenhar();
  }
  if (acao === 'add-cat') {
    const nome = tela.querySelector('[data-nova-categoria]').value.trim();
    if (!nome) return;
    garantirCategoria(nome, tela.querySelector('[data-novo-tipo]').value, tela.querySelector('[data-novo-icone]').value.trim());
    await salvarConfig(); return redesenhar();
  }
  if (acao === 'ren-cat') { if (await T.renomear(Number(el.dataset.i))) redesenhar(); return; }
  if (acao === 'del-cat') { if (await T.apagar(Number(el.dataset.i))) redesenhar(); return; }
  if (acao === 'apagar') {
    if (!(await T.confirmar('Apagar tudo?', 'Todos os lançamentos, regras e metas deste aparelho serão apagados. Faça um backup antes se quiser guardar.', 'Apagar tudo', true))) return;
    await estado.banco.apagarTudo();
    await carregar({ memoria: estado.demo });
    aplicarAparencia(estado.ajustes); montarNav();
    return redesenhar();
  }
});

tela.addEventListener('change', async (ev) => {
  const el = ev.target;
  const acao = el.dataset.acao;
  if (acao === 'periodo') { T.ui.periodoId = el.value; return redesenhar(); }
  if (acao === 'filtro') { T.ui.filtroCategoria = el.value; return redesenhar(); }
  if (acao === 'modo') { estado.ajustes.modoMes = el.value; T.ui.periodoId = null; await salvarConfig(); return redesenhar(); }
  if (acao === 'meta-gasto-total') { estado.metas.gastoTotal = Number(el.value) || 0; await salvarConfig(); return redesenhar(); }
  if (acao === 'meta-investir') { estado.metas.investir = Number(el.value) || 0; await salvarConfig(); return redesenhar(); }
  if (acao === 'limite') {
    const v = Number(el.value) || 0;
    if (v) estado.metas.limites[el.dataset.cat] = v; else delete estado.metas.limites[el.dataset.cat];
    await salvarConfig(); return redesenhar();
  }
  if (acao === 'export-lista') { T.ui.exportLista = el.checked; }
  if (acao === 'ajuste') {
    const campo = el.dataset.campo;
    const numerico = campo === 'mesesMedia' || campo === 'avisoLimite';
    estado.ajustes = normalizarAjustes({ ...estado.ajustes, [campo]: numerico ? Number(el.value) : el.value });
    if (campo === 'categoriaSalario') T.ui.periodoId = null;
    await salvarConfig(); return atualizarTudo();
  }
  if (acao === 'aba-visivel') {
    const ocultas = new Set(estado.ajustes.abasOcultas);
    if (el.checked) ocultas.delete(el.dataset.aba); else ocultas.add(el.dataset.aba);
    estado.ajustes = normalizarAjustes({ ...estado.ajustes, abasOcultas: [...ocultas] });
    await salvarConfig(); return atualizarTudo();
  }
});

let tBusca;
tela.addEventListener('input', (ev) => {
  if (ev.target.dataset.acao !== 'busca') return;
  T.ui.busca = ev.target.value;
  clearTimeout(tBusca);
  tBusca = setTimeout(() => {
    const pos = ev.target.selectionStart;
    redesenhar();
    const campo = tela.querySelector('[data-acao=busca]');
    campo.focus(); campo.setSelectionRange(pos, pos);
  }, 200);
});

async function iniciar() {
  const demo = import.meta.env.MODE === 'demo' || new URLSearchParams(location.search).has('demo');
  estado.demo = demo;
  await carregar({ memoria: demo });
  if (demo && !estado.lancamentos.length) {
    estado.regras = [...regrasDemo(), ...REGRAS_PADRAO];
    garantirCategoria('Cooperativa');
    estado.metas = normalizarMetas({
      investir: 600,
      limites: { 'Comer fora': 450, Mercado: 900 },
      gastoTotal: 3000,
      personalizadas: [{ id: 'demo-lazer', nome: 'Lazer', tipo: 'maximo', categorias: ['Comer fora', 'Beleza', 'TikTok'], valor: 700 }],
    });
    for (const [nome, icone] of [['Mercado', '🛒'], ['Comer fora', '🍔'], ['Farmácia', '💊'], ['Salário', '💼']]) {
      const c = estado.categorias.find((x) => x.nome === nome);
      if (c) c.icone = icone;
    }
    estado.ultimoBackup = new Date().toISOString();
    const hoje = new Date();
    estado.lancamentos = aplicarRegras(gerarDemo(new Date(hoje.getFullYear(), hoje.getMonth(), 26)), estado.regras);
    for (const l of estado.lancamentos) garantirCategoria(l.categoria);
    await salvarLancamentos();
    await salvarConfig();
  }
  aplicarAparencia(estado.ajustes);
  montarNav();
  desenhar();
  if (!demo) {
    // Pede ao Safari para não apagar os dados deste site.
    if (navigator.storage?.persist) {
      T.ui.persistente = (await navigator.storage.persisted?.()) || (await navigator.storage.persist().catch(() => false));
    }
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
    }
  }
}

iniciar();
