// Gera um HTML autocontido com os dados "congelados" de um período,
// para compartilhar (ex.: mandar para o namorado ver). Sem scripts e sem rede.

import { escaparHtml as e, moeda, dataBR } from './texto.js';

export function gerarHtmlResumo({ periodo, resumo, lancamentos, incluirLancamentos = true, geradoEm = new Date(), acento = '#2f6fde' }) {
  const cor = /^#[0-9a-f]{6}$/i.test(acento) ? acento : '#2f6fde';
  const cats = [...resumo.porCategoria.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...cats.map(([, v]) => v));
  const barras = cats
    .map(([c, v]) => `<div class="cat"><div class="linha"><span>${e(c)}</span><b>${e(moeda(v))}</b></div><div class="trilho"><div class="barra" style="width:${((v / max) * 100).toFixed(1)}%"></div></div></div>`)
    .join('');
  const lista = incluirLancamentos
    ? `<h2>Lançamentos</h2><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="n">Valor</th></tr></thead><tbody>${lancamentos
        .slice()
        .sort((a, b) => b.data.localeCompare(a.data))
        .map((l) => `<tr${l.repasse ? ' class="rep"' : ''}><td>${e(dataBR(l.data))}</td><td>${e(l.contraparte || l.tipo)}<small>${e(l.tipo)}</small></td><td>${e(l.repasse ? 'Repasse' : l.categoria)}</td><td class="n ${l.valor < 0 ? 'neg' : 'pos'}">${e(moeda(l.valor))}</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  const quando = geradoEm.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Resumo ${e(periodo.rotulo)}</title>
<style>
:root{--fundo:#f6f7f9;--cartao:#fff;--texto:#16181d;--suave:#5c6370;--acento:#2f6fde;--neg:#c2362f;--pos:#1d8a4f;--linha:#e3e6eb}
@media (prefers-color-scheme:dark){:root{--fundo:#0f1115;--cartao:#1a1d23;--texto:#eef0f3;--suave:#9aa2ad;--acento:#6ea0ff;--neg:#ff7a70;--pos:#4fd18b;--linha:#2a2e36}}
body{margin:0;font:17px/1.45 -apple-system,system-ui,sans-serif;background:var(--fundo);color:var(--texto);padding:16px;max-width:720px;margin:auto}
h1{font-size:24px;margin:0 0 4px}h2{font-size:19px;margin:28px 0 10px}
.sub{color:var(--suave);font-size:14px;margin:0 0 18px}
.grade{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.kpi{background:var(--cartao);border-radius:14px;padding:14px}.kpi span{display:block;color:var(--suave);font-size:14px}.kpi b{font-size:19px;overflow-wrap:anywhere}
.cat{background:var(--cartao);border-radius:12px;padding:10px 14px;margin-bottom:8px}
.linha{display:flex;justify-content:space-between;gap:8px}.trilho{height:8px;background:var(--linha);border-radius:4px;margin-top:6px}.barra{height:8px;background:${cor};border-radius:4px}
table{width:100%;border-collapse:collapse;font-size:15px;background:var(--cartao);border-radius:12px;overflow:hidden}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--linha);vertical-align:top}th{font-size:13px;color:var(--suave)}
td small{display:block;color:var(--suave);font-size:12px}.n{text-align:right;white-space:nowrap}.neg{color:var(--neg)}.pos{color:var(--pos)}
tr.rep td{opacity:.55}footer{color:var(--suave);font-size:13px;margin-top:24px}
</style></head><body>
<h1>Resumo: ${e(periodo.rotulo)}</h1>
<p class="sub">Foto dos dados gerada em ${e(quando)}. Este arquivo não se atualiza sozinho.</p>
<div class="grade">
<div class="kpi"><span>Renda</span><b class="pos">${e(moeda(resumo.renda))}</b></div>
<div class="kpi"><span>Gastos</span><b class="neg">${e(moeda(resumo.gastos))}</b></div>
<div class="kpi"><span>Investido</span><b>${e(moeda(resumo.investido))}</b></div>
<div class="kpi"><span>Saldo livre</span><b>${e(moeda(resumo.saldoLivre))}</b></div>
</div>
<h2>Gastos por categoria</h2>${barras || '<p class="sub">Sem gastos no período.</p>'}
${lista}
<footer>Gerado pelo Controle de Gastos. Repasses aparecem apagados e ficam fora dos totais.</footer>
</body></html>`;
}
