// Cálculos de resumo: renda, gastos, investido, saldo livre e totais por categoria.
// Repasses ficam fora de tudo.

import { OUTROS } from './categorias.js';

export function tipoDaCategoria(nome, categorias) {
  return categorias.find((c) => c.nome === nome)?.tipo ?? 'gasto';
}

export function resumir(lancamentos, categorias, categoriaSalario = 'Salário') {
  let renda = 0, gastos = 0, investido = 0, salario = 0;
  const porCategoria = new Map();
  for (const l of lancamentos) {
    if (l.repasse) continue;
    const cat = l.categoria || OUTROS;
    const tipo = tipoDaCategoria(cat, categorias);
    if (tipo === 'investimento') {
      investido -= l.valor; // aplicação (saída) soma; resgate (entrada) desconta
    } else if (l.valor > 0) {
      renda += l.valor;
      if (cat === categoriaSalario) salario += l.valor;
    } else {
      gastos += -l.valor;
      porCategoria.set(cat, (porCategoria.get(cat) || 0) - l.valor);
    }
  }
  const r2 = (n) => Math.round(n * 100) / 100;
  return {
    renda: r2(renda),
    gastos: r2(gastos),
    investido: r2(investido),
    salario: r2(salario),
    saldoLivre: r2(renda - gastos - investido),
    porCategoria,
  };
}

// Média por categoria dos N períodos anteriores ao índice dado.
export function mediaAnterior(listaPeriodos, idx, todos, categorias, n = 3, noPeriodo, categoriaSalario) {
  const anteriores = listaPeriodos.slice(Math.max(0, idx - n), idx);
  const soma = new Map();
  for (const p of anteriores) {
    const { porCategoria } = resumir(noPeriodo(todos, p), categorias, categoriaSalario);
    for (const [c, v] of porCategoria) soma.set(c, (soma.get(c) || 0) + v);
  }
  const media = new Map();
  for (const [c, v] of soma) media.set(c, anteriores.length ? v / anteriores.length : 0);
  return { media, quantos: anteriores.length };
}
