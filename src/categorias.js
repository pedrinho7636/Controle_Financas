// Regras de categoria por palavra-chave e sugestão de repasses.
// Aqui ficam SÓ regras genéricas. Regras com nomes de pessoas ou lojas
// ficam no aparelho (criadas no app ou importadas por backup), nunca no código.

import { normalizar, somarDias } from './texto.js';

export const OUTROS = 'Outros';

// tipo: 'gasto' | 'renda' | 'investimento'
export const CATEGORIAS_PADRAO = [
  { nome: 'Salário', tipo: 'renda' },
  { nome: 'Rendimentos', tipo: 'renda' },
  { nome: 'Mercado', tipo: 'gasto' },
  { nome: 'Farmácia', tipo: 'gasto' },
  { nome: 'Comer fora', tipo: 'gasto' },
  { nome: 'Beleza', tipo: 'gasto' },
  { nome: 'TikTok', tipo: 'gasto' },
  { nome: 'Investimento', tipo: 'investimento' },
  { nome: 'Poupança', tipo: 'investimento' },
  { nome: OUTROS, tipo: 'gasto' },
];

const r = (palavra, categoria) => ({ palavra, categoria });
export const REGRAS_PADRAO = [
  r('liquido de vencimento', 'Salário'),
  r('medicamentos', 'Farmácia'),
  r('farmacia', 'Farmácia'),
  r('drogaria', 'Farmácia'),
  r('supermercado', 'Mercado'),
  r('mercado', 'Mercado'),
  r('ifood', 'Comer fora'),
  r('lanches', 'Comer fora'),
  r('burger', 'Comer fora'),
  r('panificadora', 'Comer fora'),
  r('padaria', 'Comer fora'),
  r('doces', 'Comer fora'),
  r('sorvete', 'Comer fora'),
  r('restaurante', 'Comer fora'),
  r('pizzaria', 'Comer fora'),
  r('bytedance', 'TikTok'),
  r('cosmeticos', 'Beleza'),
  r('resg poup', 'Poupança'),
  r('poupanca', 'Poupança'),
  r('remuneracao', 'Rendimentos'),
];

// A regra vale se a palavra aparecer na contraparte ou no tipo do lançamento.
export function categorizar(l, regras) {
  const alvo = normalizar(l.contraparte) + ' | ' + normalizar(l.tipo);
  for (const regra of regras) {
    const p = normalizar(regra.palavra);
    if (p && alvo.includes(p)) return regra.categoria;
  }
  return OUTROS;
}

// Aplica as regras a quem não foi categorizado à mão.
export function aplicarRegras(lancamentos, regras) {
  for (const l of lancamentos) if (!l.manual) l.categoria = categorizar(l, regras);
  return lancamentos;
}

export function idPar(a, b) { return [a.chave, b.chave].sort().join('<>'); }

// Sugere pares de repasse: um recebido e um enviado com valores até 5% diferentes,
// no mesmo dia ou no dia seguinte (em qualquer ordem). Cada lançamento entra em
// no máximo um par; pares recusados não voltam.
export function sugerirRepasses(lancamentos, recusados = new Set()) {
  const livres = lancamentos.filter((l) => !l.repasse);
  const entradas = livres.filter((l) => l.valor > 0).sort((a, b) => a.data.localeCompare(b.data));
  const saidas = livres.filter((l) => l.valor < 0);
  const usados = new Set();
  const pares = [];
  for (const e of entradas) {
    let melhor = null;
    for (const s of saidas) {
      if (usados.has(s.chave)) continue;
      const proxDia = s.data === e.data || s.data === somarDias(e.data, 1) || e.data === somarDias(s.data, 1);
      if (!proxDia) continue;
      const a = e.valor, b = -s.valor;
      const dif = Math.abs(a - b) / Math.max(a, b);
      if (dif > 0.05) continue;
      if (recusados.has(idPar(e, s))) continue;
      if (!melhor || dif < melhor.dif) melhor = { s, dif };
    }
    if (melhor) {
      usados.add(melhor.s.chave);
      pares.push({ id: idPar(e, melhor.s), recebido: e, enviado: melhor.s });
    }
  }
  return pares;
}
