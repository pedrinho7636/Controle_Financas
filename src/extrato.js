// Converte as linhas do .xlsx do banco em lançamentos.
// Formato: cabeçalho "Data | Descrição | Valor | Saldo" (linha variável).
// Cada lançamento ocupa 2 linhas: a 1ª tem data, tipo, valor e saldo;
// a 2ª tem só a contraparte na coluna da descrição (pode vir vazia).

import { normalizar } from './texto.js';

export function converterData(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null; // fora de 1954..2119: não é data
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    let ano = parseInt(m[3], 10);
    if (ano < 100) ano += 2000;
    return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

export function converterValor(v) {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  if (v == null) return null;
  let s = String(v).replace(/R\$|\s/g, '');
  if (!s) return null;
  let negativo = false;
  if (/^\(.*\)$/.test(s)) { negativo = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { negativo = true; s = s.slice(0, -1); }
  if (s.startsWith('-')) { negativo = true; s = s.slice(1); }
  if (s.startsWith('+')) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(parseFloat(s) * 100) / 100;
  return negativo ? -n : n;
}

export function chaveLancamento(l) {
  return [l.data, l.valor.toFixed(2), l.saldo == null ? '' : l.saldo.toFixed(2), normalizar(l.contraparte)].join('|');
}

function acharCabecalho(linhas) {
  for (let i = 0; i < linhas.length; i++) {
    const r = linhas[i] || [];
    const col = r.findIndex((c) => normalizar(c) === 'data');
    if (col < 0) continue;
    const idx = (nome) => r.findIndex((c) => normalizar(c).startsWith(nome));
    const desc = idx('descri');
    const valor = idx('valor');
    const saldo = idx('saldo');
    return {
      linha: i,
      data: col,
      desc: desc >= 0 ? desc : col + 1,
      valor: valor >= 0 ? valor : col + 2,
      saldo: saldo >= 0 ? saldo : col + 3,
    };
  }
  return null;
}

export function lerExtrato(linhas) {
  const cab = acharCabecalho(linhas);
  if (!cab) throw new Error('Não encontrei a linha de cabeçalho "Data" na planilha.');
  const out = [];
  const texto = (v) => (v == null ? '' : String(v).trim());
  for (let i = cab.linha + 1; i < linhas.length; i++) {
    const r = linhas[i] || [];
    const data = converterData(r[cab.data]);
    if (!data) continue;
    const valor = converterValor(r[cab.valor]);
    if (valor == null) continue; // linhas como "Saldo anterior" sem valor
    const l = {
      data,
      tipo: texto(r[cab.desc]),
      contraparte: '',
      valor,
      saldo: converterValor(r[cab.saldo]),
    };
    const prox = linhas[i + 1];
    if (prox && !converterData(prox[cab.data]) && converterValor(prox[cab.valor]) == null) {
      l.contraparte = texto(prox[cab.desc]);
      i++;
    }
    l.chave = chaveLancamento(l);
    out.push(l);
  }
  return out;
}
