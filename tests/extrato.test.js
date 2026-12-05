import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { lerXlsx } from '../src/xlsx-lite.js';
import { lerExtrato, converterData, converterValor, chaveLancamento } from '../src/extrato.js';

const arquivo = new URL('./fixtures/exemplo.xlsx', import.meta.url);

async function lerExemplo() {
  const buf = await readFile(arquivo);
  return lerExtrato(await lerXlsx(buf));
}

describe('leitor do extrato (exemplo falso)', () => {
  it('lê todos os lançamentos e ignora "Saldo anterior"', async () => {
    const l = await lerExemplo();
    expect(l).toHaveLength(11);
  });

  it('junta as duas linhas de cada lançamento', async () => {
    const [primeiro] = await lerExemplo();
    expect(primeiro).toMatchObject({
      data: '2026-11-28',
      tipo: 'Pix enviado',
      contraparte: 'Mercado Sol Nascente',
      valor: -87.35,
      saldo: 2834.56,
    });
  });

  it('aceita contraparte vazia', async () => {
    const l = await lerExemplo();
    const rem = l.find((x) => x.tipo.startsWith('Remuneracao'));
    expect(rem.contraparte).toBe('');
    expect(rem.valor).toBe(0.42);
  });

  it('lê data em texto e em célula de data', async () => {
    const l = await lerExemplo();
    expect(l.at(-1).data).toBe('2026-11-03');
    expect(l.at(-1).contraparte).toBe('Padaria Pao Quente');
  });

  it('gera chaves únicas', async () => {
    const l = await lerExemplo();
    expect(new Set(l.map((x) => x.chave)).size).toBe(l.length);
  });

  it('acha o cabeçalho em qualquer linha', () => {
    const linhas = [['x'], [], ['Data', 'Descrição', 'Valor', 'Saldo'], ['01/02/2026', 'Pix recebido', '1.234,56', '2.000,00'], [null, 'Fulano']];
    const [l] = lerExtrato(linhas);
    expect(l).toMatchObject({ data: '2026-02-01', valor: 1234.56, saldo: 2000, contraparte: 'Fulano' });
  });

  it('não junta a linha seguinte quando ela já é outro lançamento', () => {
    const linhas = [['Data', 'Descrição', 'Valor', 'Saldo'], ['01/02/2026', 'Tarifa', -5, 10], ['02/02/2026', 'Pix recebido', 3, 13], [null, 'Beltrano']];
    const l = lerExtrato(linhas);
    expect(l.map((x) => x.contraparte)).toEqual(['', 'Beltrano']);
  });

  it('falha com mensagem clara sem cabeçalho', () => {
    expect(() => lerExtrato([['a', 'b']])).toThrow(/Data/);
  });
});

describe('conversões', () => {
  it('datas', () => {
    expect(converterData(46359)).toBe('2026-12-03');
    expect(converterData('3/12/26')).toBe('2026-12-03');
    expect(converterData('2026-12-03T00:00:00')).toBe('2026-12-03');
    expect(converterData('Saldo')).toBeNull();
  });
  it('valores', () => {
    expect(converterValor('-101,90')).toBe(-101.9);
    expect(converterValor('R$ 1.234,56')).toBe(1234.56);
    expect(converterValor('50,00-')).toBe(-50);
    expect(converterValor(-101.9)).toBe(-101.9);
    expect(converterValor('')).toBeNull();
  });
  it('chave = data + valor + saldo + contraparte', () => {
    expect(chaveLancamento({ data: '2026-12-03', valor: -101.9, saldo: 12.9, contraparte: 'Loja  Ácme' })).toBe('2026-12-03|-101.90|12.90|loja acme');
  });
});
