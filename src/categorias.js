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

// Onde a regra procura a palavra e que lançamentos ela aceita.
// Campos opcionais (regras antigas só têm palavra e categoria):
//   campo: 'qualquer' | 'descricao' | 'tipo'   (padrão: qualquer)
//   sentido: 'todos' | 'saida' | 'entrada'     (padrão: todos)
//   exata: true para a descrição ser exatamente a palavra
//   min, max: faixa do valor, sem sinal, em reais
export const CAMPOS_REGRA = { qualquer: 'Descrição ou tipo', descricao: 'Só a descrição', tipo: 'Só o tipo' };
export const SENTIDOS_REGRA = { todos: 'Entradas e saídas', saida: 'Só saídas', entrada: 'Só entradas' };

export function regraBate(l, regra) {
  const p = normalizar(regra.palavra);
  if (!p) return false;
  const sentido = regra.sentido || 'todos';
  if (sentido === 'saida' && !(l.valor < 0)) return false;
  if (sentido === 'entrada' && !(l.valor > 0)) return false;
  const v = Math.abs(l.valor || 0);
  if (Number(regra.min) > 0 && v < Number(regra.min)) return false;
  if (Number(regra.max) > 0 && v > Number(regra.max)) return false;
  const campo = regra.campo || 'qualquer';
  const textos = campo === 'descricao' ? [l.contraparte] : campo === 'tipo' ? [l.tipo] : [l.contraparte, l.tipo];
  return textos.some((t) => (regra.exata ? normalizar(t) === p : normalizar(t).includes(p)));
}

// A primeira regra que bater vence.
export function categorizar(l, regras) {
  for (const regra of regras) if (regraBate(l, regra)) return regra.categoria;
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
