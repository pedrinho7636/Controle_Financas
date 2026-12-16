// Backup completo em JSON: lançamentos, regras, categorias e ajustes.

import { normalizarAjustes } from './personalizar.js';
import { normalizarMetas } from './metas.js';

export const VERSAO_BACKUP = 1;

export function montarBackup(estado) {
  return {
    app: 'controle-financas',
    versao: VERSAO_BACKUP,
    exportadoEm: new Date().toISOString(),
    lancamentos: estado.lancamentos,
    regras: estado.regras,
    categorias: estado.categorias,
    ajustes: estado.ajustes,
    metas: estado.metas,
    recusados: [...estado.recusados],
  };
}

export function validarBackup(obj) {
  if (!obj || obj.app !== 'controle-financas' || !Array.isArray(obj.lancamentos ?? [])) {
    throw new Error('Este arquivo não é um backup do Controle de Gastos.');
  }
  return obj;
}

// Junta um backup ao estado atual. Lançamentos com a mesma chave: o do backup vence.
// Regras novas entram na frente; categorias novas são acrescentadas.
export function mesclarBackup(estado, b) {
  const porChave = new Map(estado.lancamentos.map((l) => [l.chave, l]));
  for (const l of b.lancamentos || []) porChave.set(l.chave, l);
  const regrasExistentes = new Set(estado.regras.map((r) => r.palavra.toLowerCase() + '→' + r.categoria));
  const novasRegras = (b.regras || []).filter((r) => !regrasExistentes.has(r.palavra.toLowerCase() + '→' + r.categoria));
  const nomes = new Set(estado.categorias.map((c) => c.nome));
  return {
    lancamentos: [...porChave.values()],
    regras: [...novasRegras, ...estado.regras],
    categorias: [...estado.categorias, ...(b.categorias || []).filter((c) => !nomes.has(c.nome))],
    ajustes: normalizarAjustes({ ...estado.ajustes, ...(b.ajustes || {}) }),
    metas: b.metas ? normalizarMetas({ ...estado.metas, ...b.metas, limites: { ...estado.metas.limites, ...(b.metas.limites || {}) }, personalizadas: juntarMetas(estado.metas.personalizadas, b.metas.personalizadas) }) : estado.metas,
    recusados: new Set([...estado.recusados, ...(b.recusados || [])]),
  };
}

// Metas próprias do backup entram; as com o mesmo id são substituídas.
function juntarMetas(atuais = [], doBackup = []) {
  const porId = new Map((atuais || []).map((m) => [m.id, m]));
  for (const m of doBackup || []) porId.set(m.id, m);
  return [...porId.values()];
}
