// Metas: as fixas (investir por mês, limite por categoria, limite de gastos do mês)
// e as metas próprias que a pessoa cria.
//
// Meta própria: { id, nome, tipo: 'maximo' | 'minimo', categorias: [nomes], valor }
//   maximo: gastar no máximo `valor` nessas categorias (avisa perto do teto)
//   minimo: chegar a pelo menos `valor` nessas categorias (ex.: guardar, investir)

import { OUTROS } from './categorias.js';
import { tipoDaCategoria } from './resumo.js';

export const METAS_PADRAO = { investir: 0, limites: {}, gastoTotal: 0, personalizadas: [] };

export function normalizarMetas(m = {}) {
  const r = { ...METAS_PADRAO, ...m };
  r.limites = { ...(m.limites || {}) };
  r.gastoTotal = Number(r.gastoTotal) || 0;
  r.personalizadas = (Array.isArray(r.personalizadas) ? r.personalizadas : [])
    .filter((x) => x && x.nome)
    .map((x) => ({ id: x.id || novoId(), nome: String(x.nome), tipo: x.tipo === 'minimo' ? 'minimo' : 'maximo', categorias: [...(x.categorias || [])], valor: Number(x.valor) || 0 }));
  return r;
}

export function novoId() {
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Quanto se moveu nas categorias da meta, no sentido "natural" de cada tipo:
// gasto e investimento contam as saídas (resgate desconta); renda conta as entradas.
export function progressoMeta(meta, lancamentos, categorias) {
  const alvo = new Set(meta.categorias);
  let atual = 0;
  for (const l of lancamentos) {
    if (l.repasse) continue;
    const cat = l.categoria || OUTROS;
    if (!alvo.has(cat)) continue;
    atual += tipoDaCategoria(cat, categorias) === 'renda' ? l.valor : -l.valor;
  }
  atual = Math.round(atual * 100) / 100;
  const pct = meta.valor ? (Math.max(0, atual) / meta.valor) * 100 : 0;
  return { atual, pct };
}

// Situação para cores e textos: 'ok' | 'aviso' | 'estouro' (máximo) ou 'ok' | 'falta' (mínimo).
export function situacaoMeta(meta, pct, aviso = 80) {
  if (meta.tipo === 'minimo') return pct >= 100 ? 'ok' : 'falta';
  return pct >= 100 ? 'estouro' : pct >= aviso ? 'aviso' : 'ok';
}

// Mantém as metas em dia quando uma categoria muda de nome ou some.
export function renomearNasMetas(metas, antigo, novo) {
  for (const m of metas.personalizadas || []) {
    m.categorias = [...new Set(m.categorias.map((c) => (c === antigo ? novo : c)))];
  }
}
export function tirarDasMetas(metas, nome) {
  for (const m of metas.personalizadas || []) m.categorias = m.categorias.filter((c) => c !== nome);
}
