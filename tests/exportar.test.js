import { describe, it, expect } from 'vitest';
import { gerarHtmlResumo } from '../src/exportar-html.js';
import { montarBackup, mesclarBackup, validarBackup } from '../src/backup.js';

describe('exportação em HTML', () => {
  const html = gerarHtmlResumo({
    periodo: { rotulo: 'novembro de 2026' },
    resumo: { renda: 10, gastos: 5, investido: 0, saldoLivre: 5, porCategoria: new Map([['<script>', 5]]) },
    lancamentos: [{ data: '2026-11-01', valor: -5, contraparte: '<img src=x>', tipo: 'Pix', categoria: 'Outros' }],
  });
  it('escapa textos e não tem scripts nem rede', () => {
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<img/i);
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).toContain("default-src 'none'");
  });
});

describe('backup', () => {
  const base = { lancamentos: [{ chave: 'a', valor: 1 }], regras: [{ palavra: 'x', categoria: 'A' }], categorias: [{ nome: 'A', tipo: 'gasto' }], ajustes: { modoMes: 'calendario' }, metas: { investir: 0, limites: {} }, recusados: new Set() };
  it('ida e volta', () => {
    const b = validarBackup(JSON.parse(JSON.stringify(montarBackup(base))));
    const m = mesclarBackup({ ...base, lancamentos: [], regras: [], categorias: [] }, b);
    expect(m.lancamentos).toHaveLength(1);
    expect(m.regras).toHaveLength(1);
  });
  it('recusa arquivo estranho', () => {
    expect(() => validarBackup({ foo: 1 })).toThrow();
  });
});
