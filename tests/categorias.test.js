import { describe, it, expect } from 'vitest';
import { categorizar, REGRAS_PADRAO, sugerirRepasses, idPar, CATEGORIAS_PADRAO } from '../src/categorias.js';
import { resumir } from '../src/resumo.js';
import { periodosSalario, periodosCalendario } from '../src/periodo.js';

const L = (data, valor, contraparte = '', tipo = 'Pix enviado', extra = {}) => ({ data, valor, contraparte, tipo, saldo: 0, chave: `${data}|${valor}|${contraparte}`, ...extra });

describe('regras de categoria', () => {
  it('casa palavra na contraparte sem acento e sem maiúscula', () => {
    expect(categorizar(L('2026-01-01', -10, 'FARMÁCIA Central'), REGRAS_PADRAO)).toBe('Farmácia');
    expect(categorizar(L('2026-01-01', -10, 'iFood *Pedido'), REGRAS_PADRAO)).toBe('Comer fora');
  });
  it('casa pelo tipo (salário, poupança, rendimento)', () => {
    expect(categorizar(L('2026-01-05', 2000, 'Empresa', 'Liquido de vencimento'), REGRAS_PADRAO)).toBe('Salário');
    expect(categorizar(L('2026-01-05', 200, '', 'Resg poup automatico'), REGRAS_PADRAO)).toBe('Poupança');
    expect(categorizar(L('2026-01-05', 0.4, '', 'Remuneracao aplicacao automatica'), REGRAS_PADRAO)).toBe('Rendimentos');
  });
  it('cai em Outros quando nada bate', () => {
    expect(categorizar(L('2026-01-01', -10, 'Fulano de Tal'), REGRAS_PADRAO)).toBe('Outros');
  });
  it('regra da pessoa vem antes das padrão', () => {
    const regras = [{ palavra: 'loja x', categoria: 'Beleza' }, ...REGRAS_PADRAO];
    expect(categorizar(L('2026-01-01', -10, 'Loja X Mercado'), regras)).toBe('Beleza');
  });
});

describe('repasses', () => {
  it('sugere recebido + enviado parecidos no mesmo dia ou no seguinte', () => {
    const a = L('2026-01-10', 150, 'Carla');
    const b = L('2026-01-11', -149, 'Ana');
    const c = L('2026-01-15', -150, 'Outro');
    const pares = sugerirRepasses([a, b, c]);
    expect(pares).toHaveLength(1);
    expect(pares[0].enviado).toBe(b);
  });
  it('ignora diferença acima de 5% e datas distantes', () => {
    expect(sugerirRepasses([L('2026-01-10', 100), L('2026-01-10', -94)])).toHaveLength(0);
    expect(sugerirRepasses([L('2026-01-10', 100), L('2026-01-12', -100)])).toHaveLength(0);
  });
  it('não repete par recusado nem lançamento já marcado', () => {
    const a = L('2026-01-10', 100), b = L('2026-01-10', -100);
    expect(sugerirRepasses([a, b], new Set([idPar(a, b)]))).toHaveLength(0);
    expect(sugerirRepasses([{ ...a, repasse: 'x' }, b])).toHaveLength(0);
  });
});

describe('resumo e períodos', () => {
  const lista = [
    L('2026-01-05', 2000, 'Empresa', 'Liquido de vencimento', { categoria: 'Salário' }),
    L('2026-01-06', -300, 'Mercado', 'Pix', { categoria: 'Mercado' }),
    L('2026-01-07', -500, 'Corretora', 'Pix', { categoria: 'Investimento' }),
    L('2026-01-08', 100, 'Carla', 'Pix', { categoria: 'Outros', repasse: 'p1' }),
    L('2026-01-08', -100, 'Ana', 'Pix', { categoria: 'Outros', repasse: 'p1' }),
    L('2026-02-05', 2000, 'Empresa', 'Liquido de vencimento', { categoria: 'Salário' }),
  ];
  it('repasses ficam fora; investimento separado', () => {
    const r = resumir(lista.slice(0, 5), CATEGORIAS_PADRAO);
    expect(r).toMatchObject({ renda: 2000, gastos: 300, investido: 500, saldoLivre: 1200, salario: 2000 });
  });
  it('mês de salário vai de um pagamento até o dia anterior ao próximo', () => {
    const p = periodosSalario(lista);
    expect(p[0]).toMatchObject({ inicio: '2026-01-05', fim: '2026-02-04' });
    expect(p[1].inicio).toBe('2026-02-05');
  });
  it('mês do calendário', () => {
    expect(periodosCalendario(lista).map((p) => p.id)).toEqual(['2026-01', '2026-02']);
  });
});

import { renomearCategoria, apagarCategoria, normalizarAjustes, abasVisiveis, ABAS_INFO } from '../src/personalizar.js';

describe('personalização', () => {
  const novoEstado = () => ({
    categorias: [{ nome: 'Mercado', tipo: 'gasto' }, { nome: 'Feira', tipo: 'gasto' }, { nome: 'Salário', tipo: 'renda' }, { nome: 'Outros', tipo: 'gasto' }],
    regras: [{ palavra: 'mercado', categoria: 'Mercado' }, { palavra: 'feira', categoria: 'Feira' }],
    lancamentos: [L('2026-01-02', -10, 'Mercado Bom'), L('2026-01-03', -5, 'Feira Livre'), L('2026-01-04', -7, 'Loja', 'Pix enviado', { manual: true })],
    metas: { investir: 0, limites: { Mercado: 500 } },
    ajustes: normalizarAjustes({}),
  });

  it('renomeia em lançamentos, regras, limites e salário', () => {
    const s = novoEstado();
    s.lancamentos[0].categoria = 'Mercado';
    expect(renomearCategoria(s, 'Mercado', 'Supermercado')).toBe(true);
    expect(s.categorias.map((c) => c.nome)).toContain('Supermercado');
    expect(s.lancamentos[0].categoria).toBe('Supermercado');
    expect(s.regras[0].categoria).toBe('Supermercado');
    expect(s.metas.limites).toEqual({ Supermercado: 500 });
    renomearCategoria(s, 'Salário', 'Pagamento');
    expect(s.ajustes.categoriaSalario).toBe('Pagamento');
  });

  it('renomear para um nome que já existe junta as duas', () => {
    const s = novoEstado();
    s.lancamentos[1].categoria = 'Feira';
    renomearCategoria(s, 'Feira', 'Mercado');
    expect(s.categorias.filter((c) => c.nome === 'Mercado')).toHaveLength(1);
    expect(s.categorias.some((c) => c.nome === 'Feira')).toBe(false);
    expect(s.lancamentos[1].categoria).toBe('Mercado');
  });

  it('não renomeia Outros', () => {
    expect(renomearCategoria(novoEstado(), 'Outros', 'X')).toBe(false);
  });

  it('apagar devolve os lançamentos às regras que sobraram', () => {
    const s = novoEstado();
    s.lancamentos[2].categoria = 'Feira';
    s.lancamentos[1].categoria = 'Feira';
    const afetados = apagarCategoria(s, 'Feira');
    expect(afetados).toHaveLength(2);
    expect(s.lancamentos[1].categoria).toBe('Outros');
    expect(s.lancamentos[2].manual).toBe(false);
    expect(s.regras.some((r) => r.categoria === 'Feira')).toBe(false);
    expect(apagarCategoria(s, 'Outros')).toBe(false);
  });

  it('ajustes antigos ganham os padrões e Ajustes nunca some', () => {
    const a = normalizarAjustes({ modoMes: 'salario', abasOcultas: ['metas', 'ajustes'], abaInicial: 'metas', cor: 'inexistente' });
    expect(a.modoMes).toBe('salario');
    expect(a.cor).toBe('azul');
    expect(a.abasOcultas).toEqual(['metas']);
    expect(a.abaInicial).toBe('ajustes');
    expect(abasVisiveis(ABAS_INFO, a).map(([id]) => id)).toEqual(['mes', 'categorias', 'lancamentos', 'exportar', 'ajustes']);
  });

  it('resumo usa a categoria de salário escolhida', () => {
    const r = resumir([L('2026-01-05', 1000, 'Empresa', 'Pix', { categoria: 'Pagamento' })], [{ nome: 'Pagamento', tipo: 'renda' }], 'Pagamento');
    expect(r.salario).toBe(1000);
  });
});

import { regraBate } from '../src/categorias.js';
import { progressoMeta, situacaoMeta, normalizarMetas } from '../src/metas.js';

describe('regras com opções', () => {
  const pix = L('2026-01-02', -50, 'Maria Loja', 'Pix enviado');
  it('procura só na descrição ou só no tipo', () => {
    expect(regraBate(pix, { palavra: 'pix', categoria: 'X', campo: 'descricao' })).toBe(false);
    expect(regraBate(pix, { palavra: 'pix', categoria: 'X', campo: 'tipo' })).toBe(true);
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X' })).toBe(true);
  });
  it('filtra por entrada/saída e por faixa de valor', () => {
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', sentido: 'entrada' })).toBe(false);
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', sentido: 'saida' })).toBe(true);
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', min: 60 })).toBe(false);
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', min: 10, max: 50 })).toBe(true);
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', max: 40 })).toBe(false);
  });
  it('texto exato', () => {
    expect(regraBate(pix, { palavra: 'maria', categoria: 'X', exata: true })).toBe(false);
    expect(regraBate(pix, { palavra: 'MARIA LOJA', categoria: 'X', exata: true })).toBe(true);
  });
  it('a primeira que bater vence, mesmo com opções', () => {
    const regras = [{ palavra: 'maria', categoria: 'Grande', min: 100 }, { palavra: 'maria', categoria: 'Pequena' }];
    expect(categorizar(pix, regras)).toBe('Pequena');
  });
});

describe('metas próprias', () => {
  const cats = [{ nome: 'Comer fora', tipo: 'gasto' }, { nome: 'Beleza', tipo: 'gasto' }, { nome: 'Poupança', tipo: 'investimento' }, { nome: 'Extra', tipo: 'renda' }];
  const lista = [
    L('2026-01-02', -100, 'a', 'Pix', { categoria: 'Comer fora' }),
    L('2026-01-03', -50, 'b', 'Pix', { categoria: 'Beleza' }),
    L('2026-01-04', -999, 'c', 'Pix', { categoria: 'Comer fora', repasse: 'x' }),
    L('2026-01-05', -300, 'd', 'Pix', { categoria: 'Poupança' }),
    L('2026-01-06', 100, 'e', 'Pix', { categoria: 'Poupança' }),
    L('2026-01-07', 80, 'f', 'Pix', { categoria: 'Extra' }),
  ];
  it('soma as categorias escolhidas e ignora repasses', () => {
    const m = { tipo: 'maximo', categorias: ['Comer fora', 'Beleza'], valor: 200 };
    const r = progressoMeta(m, lista, cats);
    expect(r.atual).toBe(150);
    expect(r.pct).toBe(75);
    expect(situacaoMeta(m, r.pct, 70)).toBe('aviso');
    expect(situacaoMeta(m, r.pct, 80)).toBe('ok');
  });
  it('investimento desconta resgate e renda conta entrada', () => {
    expect(progressoMeta({ tipo: 'minimo', categorias: ['Poupança'], valor: 400 }, lista, cats).atual).toBe(200);
    expect(progressoMeta({ tipo: 'minimo', categorias: ['Extra'], valor: 80 }, lista, cats).pct).toBe(100);
  });
  it('metas antigas ganham os campos novos', () => {
    const m = normalizarMetas({ investir: 100, limites: { A: 1 } });
    expect(m.personalizadas).toEqual([]);
    expect(m.gastoTotal).toBe(0);
    expect(m.limites).toEqual({ A: 1 });
  });
  it('renomear e apagar categoria atualizam as metas', () => {
    const s = { categorias: [...cats.map((c) => ({ ...c })), { nome: 'Outros', tipo: 'gasto' }], regras: [], lancamentos: [], ajustes: normalizarAjustes({}),
      metas: normalizarMetas({ personalizadas: [{ id: '1', nome: 'Lazer', tipo: 'maximo', categorias: ['Comer fora', 'Beleza'], valor: 10 }] }) };
    renomearCategoria(s, 'Comer fora', 'Restaurantes');
    expect(s.metas.personalizadas[0].categorias).toEqual(['Restaurantes', 'Beleza']);
    apagarCategoria(s, 'Beleza');
    expect(s.metas.personalizadas[0].categorias).toEqual(['Restaurantes']);
  });
});
