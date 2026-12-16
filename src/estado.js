// Estado do app: carregado do banco do aparelho e salvo a cada mudança.

import { abrirBanco } from './db.js';
import { REGRAS_PADRAO, CATEGORIAS_PADRAO, aplicarRegras, sugerirRepasses } from './categorias.js';
import { periodos } from './periodo.js';
import { AJUSTES_PADRAO, normalizarAjustes } from './personalizar.js';
import { METAS_PADRAO, normalizarMetas } from './metas.js';

export const estado = {
  banco: null,
  lancamentos: [],
  regras: [],
  categorias: [],
  ajustes: { ...AJUSTES_PADRAO },
  metas: normalizarMetas(METAS_PADRAO),
  recusados: new Set(),
  ultimoBackup: null,
  demo: false,
};

export async function carregar({ memoria = false } = {}) {
  estado.banco = await abrirBanco({ memoria });
  const b = estado.banco;
  estado.lancamentos = await b.todos();
  estado.regras = await b.lerConfig('regras', REGRAS_PADRAO);
  estado.categorias = await b.lerConfig('categorias', CATEGORIAS_PADRAO);
  estado.ajustes = normalizarAjustes(await b.lerConfig('ajustes', {}));
  estado.metas = normalizarMetas(await b.lerConfig('metas', {}));
  estado.recusados = new Set(await b.lerConfig('recusados', []));
  estado.ultimoBackup = await b.lerConfig('ultimoBackup', null);
}

export async function salvarConfig() {
  const b = estado.banco;
  await b.gravarConfig('regras', estado.regras);
  await b.gravarConfig('categorias', estado.categorias);
  await b.gravarConfig('ajustes', estado.ajustes);
  await b.gravarConfig('metas', estado.metas);
  await b.gravarConfig('recusados', [...estado.recusados]);
  await b.gravarConfig('ultimoBackup', estado.ultimoBackup);
}

export async function salvarLancamentos(lista = estado.lancamentos) {
  await estado.banco.salvar(lista);
}

export async function reaplicarRegras() {
  aplicarRegras(estado.lancamentos, estado.regras);
  await salvarLancamentos();
}

export function listaPeriodos() {
  return periodos(estado.lancamentos, estado.ajustes.modoMes, estado.ajustes.categoriaSalario);
}

export function sugestoesRepasse() {
  return sugerirRepasses(estado.lancamentos, estado.recusados);
}

export function garantirCategoria(nome, tipo = 'gasto', icone = '') {
  if (!estado.categorias.some((c) => c.nome === nome)) estado.categorias.push(icone ? { nome, tipo, icone } : { nome, tipo });
}

export function precisaLembreteBackup() {
  if (!estado.lancamentos.length) return false;
  if (!estado.ultimoBackup) return true;
  return Date.now() - new Date(estado.ultimoBackup).getTime() > 30 * 86400000;
}
