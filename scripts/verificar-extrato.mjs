// Confere a leitura de um extrato real SÓ NA SUA MÁQUINA.
// Uso: npm run verificar -- caminho/para/financas.xlsx
// Mostra quantos lançamentos foram lidos e o primeiro e o último,
// para você comparar com a planilha. Nada é gravado nem enviado.

import { readFile } from 'node:fs/promises';
import { lerXlsx } from '../src/xlsx-lite.js';
import { lerExtrato } from '../src/extrato.js';

const caminho = process.argv[2];
if (!caminho) {
  console.error('Informe o arquivo: npm run verificar -- financas.xlsx');
  process.exit(1);
}
const lista = lerExtrato(await lerXlsx(await readFile(caminho)));
const fmt = (l) => `${l.data.split('-').reverse().join('/')} | ${l.tipo} | ${l.contraparte || '(sem descrição)'} | ${l.valor.toFixed(2).replace('.', ',')} | saldo ${l.saldo?.toFixed(2).replace('.', ',')}`;
console.log(`Lançamentos lidos: ${lista.length}`);
if (lista.length) {
  console.log(`Primeiro: ${fmt(lista[0])}`);
  console.log(`Último:   ${fmt(lista.at(-1))}`);
  console.log(`Chaves repetidas: ${lista.length - new Set(lista.map((l) => l.chave)).size}`);
}
