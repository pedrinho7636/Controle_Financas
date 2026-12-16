// Personalização: aparência, abas, parâmetros de cálculo e gestão de categorias.
// Tudo fica em estado.ajustes (no aparelho e no backup).

import { OUTROS, aplicarRegras } from './categorias.js';
import { renomearNasMetas, tirarDasMetas } from './metas.js';

export const AJUSTES_PADRAO = {
  modoMes: 'calendario',
  tema: 'auto', // 'auto' | 'claro' | 'escuro'
  cor: 'azul',
  letra: 'normal', // 'normal' | 'grande' | 'maior'
  abaInicial: 'mes',
  abasOcultas: [],
  categoriaSalario: 'Salário',
  mesesMedia: 3,
  avisoLimite: 80,
};

// Cor de destaque: tom para o tema claro e para o escuro.
export const CORES = {
  azul: { rotulo: 'Azul', claro: '#2f6fde', escuro: '#6c9eff' },
  roxo: { rotulo: 'Roxo', claro: '#7048e8', escuro: '#a48bff' },
  rosa: { rotulo: 'Rosa', claro: '#d6336c', escuro: '#ff7fae' },
  vermelho: { rotulo: 'Vermelho', claro: '#c92a2a', escuro: '#ff8787' },
  laranja: { rotulo: 'Laranja', claro: '#d9480f', escuro: '#ffa06b' },
  verde: { rotulo: 'Verde', claro: '#2b8a3e', escuro: '#69db7c' },
  azulPetroleo: { rotulo: 'Petróleo', claro: '#0c8599', escuro: '#4fd1e0' },
  grafite: { rotulo: 'Grafite', claro: '#495057', escuro: '#ced4da' },
};

// Abas do app, na ordem da barra de baixo.
export const ABAS_INFO = [
  ['mes', 'Mês'],
  ['categorias', 'Categorias'],
  ['lancamentos', 'Lançamentos'],
  ['metas', 'Metas'],
  ['exportar', 'Exportar'],
  ['ajustes', 'Ajustes'],
];

export const LETRAS = { normal: 1, grande: 1.12, maior: 1.25 };
export const OPCOES_MEDIA = [3, 6, 12];
export const OPCOES_AVISO = [50, 70, 80, 90];

export function normalizarAjustes(a = {}) {
  const r = { ...AJUSTES_PADRAO, ...a };
  if (!['auto', 'claro', 'escuro'].includes(r.tema)) r.tema = 'auto';
  if (!CORES[r.cor]) r.cor = 'azul';
  if (!LETRAS[r.letra]) r.letra = 'normal';
  if (!Array.isArray(r.abasOcultas)) r.abasOcultas = [];
  r.abasOcultas = r.abasOcultas.filter((id) => id !== 'ajustes');
  r.mesesMedia = Number(r.mesesMedia) || 3;
  r.avisoLimite = Number(r.avisoLimite) || 80;
  if (r.abasOcultas.includes(r.abaInicial)) r.abaInicial = 'ajustes';
  return r;
}

export function corDestaque(ajustes, escuro = false) {
  const c = CORES[ajustes?.cor] || CORES.azul;
  return escuro ? c.escuro : c.claro;
}

// Abas que aparecem na barra de baixo. Ajustes nunca some.
export function abasVisiveis(abas, ajustes) {
  const ocultas = new Set(ajustes?.abasOcultas || []);
  return abas.filter(([id]) => id === 'ajustes' || !ocultas.has(id));
}

// Renomeia uma categoria em todos os lugares. Se o novo nome já existir, junta as duas.
export function renomearCategoria(estado, antigo, novo) {
  novo = String(novo || '').trim();
  if (!novo || novo === antigo) return false;
  if (antigo === OUTROS) return false;
  const jaExiste = estado.categorias.some((c) => c.nome === novo);
  if (jaExiste) estado.categorias = estado.categorias.filter((c) => c.nome !== antigo);
  else for (const c of estado.categorias) if (c.nome === antigo) c.nome = novo;
  for (const l of estado.lancamentos) if (l.categoria === antigo) l.categoria = novo;
  for (const r of estado.regras) if (r.categoria === antigo) r.categoria = novo;
  const lim = estado.metas?.limites || {};
  if (antigo in lim) {
    if (!(novo in lim)) lim[novo] = lim[antigo];
    delete lim[antigo];
  }
  if (estado.metas) renomearNasMetas(estado.metas, antigo, novo);
  if (estado.ajustes?.categoriaSalario === antigo) estado.ajustes.categoriaSalario = novo;
  return true;
}

// Apaga uma categoria: as regras dela somem e os lançamentos voltam a ser
// categorizados pelas regras que sobraram (ou caem em Outros).
export function apagarCategoria(estado, nome) {
  if (nome === OUTROS) return false;
  if (!estado.categorias.some((c) => c.nome === nome)) return false;
  estado.categorias = estado.categorias.filter((c) => c.nome !== nome);
  estado.regras = estado.regras.filter((r) => r.categoria !== nome);
  if (estado.metas?.limites) delete estado.metas.limites[nome];
  if (estado.metas) tirarDasMetas(estado.metas, nome);
  const afetados = estado.lancamentos.filter((l) => l.categoria === nome);
  for (const l of afetados) { l.manual = false; l.categoria = OUTROS; }
  aplicarRegras(afetados, estado.regras);
  if (!estado.categorias.some((c) => c.nome === OUTROS)) estado.categorias.push({ nome: OUTROS, tipo: 'gasto' });
  return afetados;
}

// Aplica tema, cor e tamanho da letra na página.
export function aplicarAparencia(ajustes, doc = document) {
  const raiz = doc.documentElement;
  const a = normalizarAjustes(ajustes);
  if (a.tema === 'auto') delete raiz.dataset.tema; else raiz.dataset.tema = a.tema;
  raiz.style.setProperty('--acento-claro', corDestaque(a, false));
  raiz.style.setProperty('--acento-escuro', corDestaque(a, true));
  raiz.style.setProperty('--zoom', String(LETRAS[a.letra]));
  // Cor da barra de status do iPhone.
  for (const m of doc.querySelectorAll('meta[name=theme-color]')) {
    const escuro = a.tema === 'escuro' || (a.tema === 'auto' && m.media.includes('dark'));
    m.content = escuro ? '#0e1014' : '#f4f5f8';
  }
}
