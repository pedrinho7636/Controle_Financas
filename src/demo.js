// Dados FICTÍCIOS para o modo demonstração (mockup). Nenhum nome é real.

import { chaveLancamento } from './extrato.js';
import { somarDias } from './texto.js';

const LOJAS = [
  ['Pix enviado', 'Supermercado Bom Preço', 'Mercado', [60, 260], 5],
  ['Compra no debito', 'Mercado da Esquina', 'Mercado', [15, 70], 4],
  ['Pix enviado', 'Farmácia Vida Plena', 'Farmácia', [20, 90], 2],
  ['Compra no debito', 'iFood *Pedido', 'Comer fora', [30, 85], 5],
  ['Pix enviado', 'Lanches do Zé', 'Comer fora', [18, 45], 3],
  ['Pix enviado', 'Padaria Trigo Dourado', 'Comer fora', [8, 30], 4],
  ['Pix enviado', 'Sorveteria Polar', 'Comer fora', [12, 35], 1],
  ['Compra no debito', 'Bytedance Pte Ltd', 'TikTok', [10, 40], 1],
  ['Pix enviado', 'Cosmeticos Bela Flor', 'Beleza', [40, 140], 1],
  ['Pix enviado', 'Cooperativa Campo Verde', 'Cooperativa', [50, 180], 2],
  ['Pix enviado', 'Posto Estrela', 'Outros', [80, 160], 1],
];

function aleatorio(semente) {
  let s = semente;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

export function regrasDemo() {
  return [{ palavra: 'cooperativa campo verde', categoria: 'Cooperativa' }];
}

export function gerarDemo(hoje = new Date()) {
  const rnd = aleatorio(42);
  const brutos = [];
  const fim = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth() - 4, 1);
  for (let m = 0; m < 5; m++) {
    const ano = inicioMes.getFullYear() + Math.floor((inicioMes.getMonth() + m) / 12);
    const mes = ((inicioMes.getMonth() + m) % 12) + 1;
    const d = (dia) => `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    brutos.push({ data: d(5), tipo: 'Liquido de vencimento', contraparte: 'Empresa Exemplo Ltda', valor: 3200 });
    brutos.push({ data: d(6), tipo: 'Pix enviado', contraparte: 'Corretora Investe Fácil', valor: -400 - Math.round(rnd() * 3) * 100 });
    brutos.push({ data: d(28), tipo: 'Remuneracao aplicacao automatica', contraparte: '', valor: Math.round(rnd() * 300) / 100 + 0.5 });
    for (const [tipo, nome, , [min, max], vezes] of LOJAS) {
      const n = Math.max(0, vezes + Math.round((rnd() - 0.5) * 2));
      for (let i = 0; i < n; i++) {
        const dia = 1 + Math.floor(rnd() * 27);
        brutos.push({ data: d(dia), tipo, contraparte: nome, valor: -Math.round((min + rnd() * (max - min)) * 100) / 100 });
      }
    }
    // Um repasse por mês: recebe de alguém e repassa no dia seguinte.
    const dr = 10 + Math.floor(rnd() * 10);
    const v = 100 + Math.round(rnd() * 150);
    brutos.push({ data: d(dr), tipo: 'Pix recebido', contraparte: 'Júlia Amiga Exemplo', valor: v });
    brutos.push({ data: somarDias(d(dr), 1), tipo: 'Pix enviado', contraparte: 'Restaurante Sabor Caseiro', valor: -Math.round(v * 0.98 * 100) / 100 });
    if (m === 2) brutos.push({ data: d(15), tipo: 'Resg poup automatico', contraparte: '', valor: 300 });
  }
  const lista = brutos.filter((l) => l.data <= fim).sort((a, b) => a.data.localeCompare(b.data));
  let saldo = 850;
  for (const l of lista) { saldo = Math.round((saldo + l.valor) * 100) / 100; l.saldo = saldo; l.chave = chaveLancamento(l); }
  return lista;
}
