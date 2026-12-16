// As seis abas do app.

import { estado, listaPeriodos, sugestoesRepasse, salvarConfig, salvarLancamentos, reaplicarRegras, garantirCategoria, precisaLembreteBackup } from '../estado.js';
import { noPeriodo } from '../periodo.js';
import { resumir, mediaAnterior } from '../resumo.js';
import { moeda, dataBR, normalizar } from '../texto.js';
import { OUTROS, CAMPOS_REGRA, SENTIDOS_REGRA, regraBate } from '../categorias.js';
import { progressoMeta, situacaoMeta, novoId } from '../metas.js';
import { gerarHtmlResumo } from '../exportar-html.js';
import { compartilharArquivo } from '../compartilhar.js';
import { abrirDialogo, confirmar, avisar, e, classeTrilho, opcoesCategorias } from './comum.js';
import { importarExtrato, exportarBackup, importarBackup } from './importar.js';
import { desenharGraficoCategorias } from './grafico.js';
import { CORES, OPCOES_MEDIA, OPCOES_AVISO, ABAS_INFO, corDestaque, renomearCategoria, apagarCategoria } from '../personalizar.js';

export const ui = { periodoId: null, filtroCategoria: '', busca: '' };

// Nome da categoria com o ícone que a pessoa escolheu (se tiver).
export function rotuloCat(nome) {
  const icone = estado.categorias.find((c) => c.nome === nome)?.icone;
  return icone ? `${icone} ${nome}` : nome;
}

const resumoDe = (lista) => resumir(lista, estado.categorias, estado.ajustes.categoriaSalario);

function periodoAtual() {
  const lista = listaPeriodos();
  if (!lista.length) return { lista, idx: -1, p: null };
  let idx = lista.findIndex((p) => p.id === ui.periodoId);
  if (idx < 0) idx = lista.length - 1;
  ui.periodoId = lista[idx].id;
  return { lista, idx, p: lista[idx] };
}

function seletorPeriodo() {
  const { lista, idx } = periodoAtual();
  if (!lista.length) return '';
  return `<div class="seletor">
    <button class="btn sec" data-acao="periodo-ant" ${idx <= 0 ? 'disabled' : ''} aria-label="Período anterior">‹</button>
    <select data-acao="periodo">${lista.map((p, i) => `<option value="${e(p.id)}" ${i === idx ? 'selected' : ''}>${e(p.rotulo)}</option>`).join('')}</select>
    <button class="btn sec" data-acao="periodo-prox" ${idx >= lista.length - 1 ? 'disabled' : ''} aria-label="Próximo período">›</button>
  </div>`;
}

function semDados() {
  return `<div class="cartao vazio"><p><b>Nenhum lançamento ainda.</b></p>
    <p class="suave">Abra o extrato .xlsx que o banco enviou (pelo app Arquivos ou anexo de e-mail salvo em Arquivos).</p>
    <button class="btn bloco" data-acao="importar">Importar extrato</button></div>`;
}

function alertasLimites(resumo) {
  const out = [];
  for (const [cat, limite] of Object.entries(estado.metas.limites || {})) {
    if (!limite) continue;
    const gasto = resumo.porCategoria.get(cat) || 0;
    const pct = (gasto / limite) * 100;
    if (pct >= estado.ajustes.avisoLimite) out.push({ cat, gasto, limite, pct });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

// ---------- Mês ----------
export function telaMes() {
  const lembrete = precisaLembreteBackup()
    ? `<div class="aviso-banner"><b>Hora do backup.</b> <span class="peq">${estado.ultimoBackup ? 'O último foi há mais de 30 dias.' : 'Você ainda não fez nenhum.'} O Safari pode apagar dados de sites pouco usados.</span>
       <div style="margin-top:10px"><button class="btn peq" data-acao="backup">Salvar backup no iCloud</button></div></div>`
    : '';
  const { p } = periodoAtual();
  if (!p) return `<h1>Mês</h1>${lembrete}${semDados()}`;
  const r = resumoDe(noPeriodo(estado.lancamentos, p));
  const base = r.salario || r.renda;
  const pct = base ? (r.gastos / base) * 100 : 0;
  const meta = estado.metas.investir || 0;
  const pctMeta = meta ? Math.max(0, (r.investido / meta) * 100) : 0;
  const alertas = alertasLimites(r);
  const sug = sugestoesRepasse().filter((s) => s.recebido.data >= p.inicio && s.recebido.data <= p.fim);
  return `<h1>Mês</h1>${lembrete}${seletorPeriodo()}
    <div class="grade">
      <div class="kpi"><span>Renda</span><b class="pos">${moeda(r.renda)}</b></div>
      <div class="kpi"><span>Gastos</span><b class="neg">${moeda(r.gastos)}</b></div>
      <div class="kpi"><span>${r.investido < 0 ? 'Resgatado' : 'Investido'}</span><b>${moeda(Math.abs(r.investido))}</b></div>
      <div class="kpi"><span>Saldo livre</span><b class="${r.saldoLivre < 0 ? 'neg' : ''}">${moeda(r.saldoLivre)}</b></div>
    </div>
    <div class="cartao">
      <div class="cat-linha"><span>Gasto do ${r.salario ? 'salário' : 'que entrou'}</span><b>${Math.round(pct)}%</b></div>
      <div class="${classeTrilho(pct, estado.ajustes.avisoLimite)}"><div style="width:${Math.min(100, pct)}%"></div></div>
      <p class="suave peq">${moeda(r.gastos)} de ${moeda(base)}</p>
    </div>
    ${meta ? `<div class="cartao"><div class="cat-linha"><span>Meta de investimento</span><b>${Math.round(pctMeta)}%</b></div>
      <div class="trilho"><div style="width:${Math.min(100, pctMeta)}%;background:var(--pos)"></div></div>
      <p class="suave peq">${moeda(r.investido)} de ${moeda(meta)}</p></div>` : ''}
    ${cartoesMetas(p, r)}
    ${alertas.map((a) => `<div class="aviso-banner"><b>${e(rotuloCat(a.cat))}</b>: ${a.pct >= 100 ? 'passou do limite' : 'já usou ' + Math.round(a.pct) + '% do limite'} (${moeda(a.gasto)} de ${moeda(a.limite)}).</div>`).join('')}
    ${sug.length ? `<a class="cartao" style="display:block;color:inherit;text-decoration:none" href="#lancamentos"><b>${sug.length} possível${sug.length > 1 ? 'is' : ''} repasse${sug.length > 1 ? 's' : ''}</b><br><span class="suave peq">Toque para conferir em Lançamentos.</span></a>` : ''}
    <button class="btn bloco sec" data-acao="importar">Importar extrato</button>`;
}

// Barra de progresso de uma meta. minimo = meta de chegar a um valor (barra verde).
function barraMeta(rotulo, atual, valor, sit, minimo = false) {
  const pct = valor ? (Math.max(0, atual) / valor) * 100 : 0;
  const cls = sit === 'estouro' ? 'trilho estouro' : sit === 'aviso' ? 'trilho aviso' : 'trilho';
  const nota = sit === 'estouro' ? ' · passou!' : sit === 'aviso' ? ' · atenção' : minimo && sit === 'ok' ? ' · conseguiu!' : '';
  return `<div class="cat-linha"><span>${rotulo}</span><b>${Math.round(pct)}%</b></div>
    <div class="${cls}"${minimo ? ' style="--barra:var(--pos)"' : ''}><div style="width:${Math.min(100, pct)}%"></div></div>
    <p class="suave peq">${moeda(atual)} de ${moeda(valor)}${nota}</p>`;
}

function textoMeta(m) {
  const cats = m.categorias.length ? m.categorias.map(rotuloCat).join(', ') : 'nenhuma categoria';
  return `${m.tipo === 'minimo' ? 'Pelo menos' : 'No máximo'} ${moeda(m.valor)} em ${cats}`;
}

// Cartões das metas no resumo do mês: limite total e metas próprias.
function cartoesMetas(p, r) {
  const aviso = estado.ajustes.avisoLimite;
  const doPeriodo = noPeriodo(estado.lancamentos, p);
  const out = [];
  const total = estado.metas.gastoTotal;
  if (total) {
    const pct = (r.gastos / total) * 100;
    out.push(`<div class="cartao">${barraMeta('Limite de gastos do mês', r.gastos, total, pct >= 100 ? 'estouro' : pct >= aviso ? 'aviso' : 'ok')}</div>`);
  }
  for (const m of estado.metas.personalizadas) {
    if (!m.valor) continue;
    const { atual, pct } = progressoMeta(m, doPeriodo, estado.categorias);
    out.push(`<div class="cartao">${barraMeta(e(m.nome), atual, m.valor, situacaoMeta(m, pct, aviso), m.tipo === 'minimo')}</div>`);
  }
  return out.join('');
}

// ---------- Categorias ----------
export function telaCategorias() {
  const { lista, idx, p } = periodoAtual();
  if (!p) return `<h1>Categorias</h1>${semDados()}`;
  const r = resumoDe(noPeriodo(estado.lancamentos, p));
  const { media, quantos } = mediaAnterior(lista, idx, estado.lancamentos, estado.categorias, estado.ajustes.mesesMedia, noPeriodo, estado.ajustes.categoriaSalario);
  const nomes = [...new Set([...r.porCategoria.keys(), ...media.keys()])].sort((a, b) => (r.porCategoria.get(b) || 0) - (r.porCategoria.get(a) || 0));
  const linhas = nomes.map((c) => {
    const atual = r.porCategoria.get(c) || 0;
    const m = media.get(c) || 0;
    const dif = m ? ((atual - m) / m) * 100 : null;
    const txt = dif == null ? 'sem histórico' : `${dif > 0 ? '+' : ''}${Math.round(dif)}% vs média`;
    return `<div class="item" style="cursor:default"><div class="meio"><div class="nome">${e(rotuloCat(c))}</div><div class="det">média ${moeda(m)} · <span class="${dif > 10 ? 'neg' : dif < -10 ? 'pos' : ''}">${txt}</span></div></div><div class="val">${moeda(atual)}</div></div>`;
  }).join('');
  return `<h1>Categorias</h1>${seletorPeriodo()}
    <div class="cartao"><div class="grafico"><canvas id="grafico-cat" aria-label="Gastos por categoria"></canvas></div>
    <p class="suave peq" style="margin-top:8px">Barra cheia: este período. Barra clara: média dos ${quantos || 0} períodos anteriores${quantos < estado.ajustes.mesesMedia ? ` (ainda não há ${estado.ajustes.mesesMedia})` : ''}.</p></div>
    <div class="lista">${linhas || '<p class="vazio suave">Sem gastos no período.</p>'}</div>`;
}
export function depoisCategorias() {
  const { lista, idx, p } = periodoAtual();
  if (!p) return;
  const r = resumoDe(noPeriodo(estado.lancamentos, p));
  const { media } = mediaAnterior(lista, idx, estado.lancamentos, estado.categorias, estado.ajustes.mesesMedia, noPeriodo, estado.ajustes.categoriaSalario);
  desenharGraficoCategorias(document.getElementById('grafico-cat'), r.porCategoria, media, estado.ajustes.mesesMedia, rotuloCat);
}

// ---------- Lançamentos ----------
export function telaLancamentos() {
  if (!estado.lancamentos.length) return `<h1>Lançamentos</h1>${semDados()}`;
  const sug = sugestoesRepasse();
  const busca = normalizar(ui.busca);
  const filtrados = estado.lancamentos
    .filter((l) => !ui.filtroCategoria || (ui.filtroCategoria === '__repasse' ? l.repasse : l.categoria === ui.filtroCategoria && !l.repasse))
    .filter((l) => !busca || normalizar(`${l.contraparte} ${l.tipo} ${l.categoria}`).includes(busca))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.saldo ?? 0) - (a.saldo ?? 0));
  const limite = 300;
  let html = '', dia = '';
  for (const l of filtrados.slice(0, limite)) {
    if (l.data !== dia) { if (dia) html += '</div>'; dia = l.data; html += `<div class="dia">${dataBR(dia)}</div><div class="lista">`; }
    html += `<button class="item ${l.repasse ? 'repasse' : ''}" data-acao="editar" data-chave="${e(l.chave)}">
      <div class="meio"><div class="nome">${e(l.contraparte || l.tipo)}</div><div class="det">${e(l.tipo)} · <span class="etq">${e(l.repasse ? 'Repasse' : rotuloCat(l.categoria))}</span></div></div>
      <div class="val ${l.valor < 0 ? 'neg' : 'pos'}">${moeda(l.valor)}</div></button>`;
  }
  if (dia) html += '</div>';
  const s = sug[0];
  const sugHtml = s ? `<div class="cartao"><b>Possível repasse</b>${sug.length > 1 ? ` <span class="etq">1 de ${sug.length}</span>` : ''}
    <p class="peq">Recebeu ${moeda(s.recebido.valor)} de ${e(s.recebido.contraparte || s.recebido.tipo)} (${dataBR(s.recebido.data)}) e enviou ${moeda(-s.enviado.valor)} para ${e(s.enviado.contraparte || s.enviado.tipo)} (${dataBR(s.enviado.data)}).</p>
    <div class="linha-botoes"><button class="btn sec peq" data-acao="recusar-par" data-par="${e(s.id)}">Não é</button><button class="btn peq" data-acao="confirmar-par" data-par="${e(s.id)}">É repasse</button></div></div>` : '';
  return `<h1>Lançamentos</h1>${sugHtml}
    <input type="search" placeholder="Buscar" value="${e(ui.busca)}" data-acao="busca" style="margin-bottom:8px">
    <select data-acao="filtro"><option value="">Todas as categorias</option>${estado.categorias.map((c) => `<option value="${e(c.nome)}" ${c.nome === ui.filtroCategoria ? 'selected' : ''}>${e(rotuloCat(c.nome))}</option>`).join('')}<option value="__repasse" ${ui.filtroCategoria === '__repasse' ? 'selected' : ''}>Repasses</option></select>
    <p class="suave peq" style="margin:8px 4px 0">${filtrados.length} lançamento${filtrados.length === 1 ? '' : 's'}${filtrados.length > limite ? `, mostrando os ${limite} mais recentes` : ''}.</p>
    <div id="lista-lanc">${html}</div>`;
}

export async function confirmarPar(id, sim) {
  const par = sugestoesRepasse().find((s) => s.id === id);
  if (!par) return;
  if (sim) {
    par.recebido.repasse = id;
    par.enviado.repasse = id;
    await salvarLancamentos([par.recebido, par.enviado]);
  } else {
    estado.recusados.add(id);
    await salvarConfig();
  }
}

export async function editarLancamento(chave) {
  const l = estado.lancamentos.find((x) => x.chave === chave);
  if (!l) return false;
  const palavra = l.contraparte || l.tipo;
  const { dialogo, resposta } = abrirDialogo(`<h2>${e(l.contraparte || l.tipo)}</h2>
    <p class="suave peq">${dataBR(l.data)} · ${e(l.tipo)} · <b class="${l.valor < 0 ? 'neg' : 'pos'}">${moeda(l.valor)}</b></p>
    <label class="campo"><span>Categoria</span><select name="cat">${opcoesCategorias(estado.categorias, l.categoria)}<option value="__nova">+ Nova categoria…</option></select></label>
    <label class="campo" hidden data-nova><span>Nome da nova categoria</span><input type="text" name="nova" maxlength="40"></label>
    <label class="check"><input type="checkbox" name="regra" checked> <span>Usar nas próximas importações</span></label>
    <label class="campo" data-palavra><span>Quando a descrição contiver</span><input type="text" name="palavra" value="${e(palavra)}"></label>
    <label class="check"><input type="checkbox" name="repasse" ${l.repasse ? 'checked' : ''}> <span>É repasse (fica fora dos totais)</span></label>
    <div class="linha-botoes"><button class="btn sec" data-valor="cancelar">Cancelar</button><button class="btn" data-valor="salvar">Salvar</button></div>`, (d) => {
    const sel = d.querySelector('[name=cat]');
    const regra = d.querySelector('[name=regra]');
    const atualizar = () => {
      d.querySelector('[data-nova]').hidden = sel.value !== '__nova';
      d.querySelector('[data-palavra]').hidden = !regra.checked;
    };
    regra.checked = false;
    regra.addEventListener('change', atualizar);
    sel.addEventListener('change', () => { regra.checked = sel.value !== l.categoria; atualizar(); });
    atualizar();
  });
  // O diálogo sai da tela ao fechar, mas os campos continuam legíveis.
  const r = await resposta;
  if (r !== 'salvar') return false;
  const f = {
    cat: dialogo.querySelector('[name=cat]').value,
    nova: dialogo.querySelector('[name=nova]').value.trim(),
    regra: dialogo.querySelector('[name=regra]').checked,
    palavra: dialogo.querySelector('[name=palavra]').value.trim(),
    repasse: dialogo.querySelector('[name=repasse]').checked,
  };
  let cat = f.cat === '__nova' ? f.nova : f.cat;
  if (!cat) cat = OUTROS;
  garantirCategoria(cat);
  if (cat !== l.categoria) { l.categoria = cat; l.manual = true; }
  if (f.repasse && !l.repasse) l.repasse = `manual:${l.chave}`;
  if (!f.repasse && l.repasse) {
    const par = l.repasse;
    for (const x of estado.lancamentos) if (x.repasse === par) { x.repasse = null; await salvarLancamentos([x]); }
  }
  await salvarLancamentos([l]);
  if (f.regra && f.palavra) {
    estado.regras = [{ palavra: f.palavra, categoria: cat }, ...estado.regras.filter((x) => normalizar(x.palavra) !== normalizar(f.palavra))];
    await salvarConfig();
    await reaplicarRegras();
  } else {
    await salvarConfig();
  }
  return true;
}

// ---------- Metas ----------
export function telaMetas() {
  const { p } = periodoAtual();
  const r = p ? resumoDe(noPeriodo(estado.lancamentos, p)) : { porCategoria: new Map(), investido: 0, gastos: 0 };
  const gastos = estado.categorias.filter((c) => c.tipo === 'gasto');
  const meta = estado.metas.investir || 0;
  const pctMeta = meta ? Math.max(0, (r.investido / meta) * 100) : 0;
  return `<h1>Metas</h1>${seletorPeriodo()}
    <div class="cartao">
      <label class="campo"><span>Quanto investir por mês (R$)</span><input type="number" inputmode="decimal" min="0" step="10" data-acao="meta-investir" value="${meta || ''}" placeholder="0"></label>
      ${meta ? `<div class="trilho"><div style="width:${Math.min(100, pctMeta)}%;background:var(--pos)"></div></div><p class="suave peq">${moeda(r.investido)} de ${moeda(meta)} (${Math.round(pctMeta)}%)</p>` : ''}
    </div>
    <div class="cartao">
      <label class="campo"><span>Limite de gastos do mês, somando tudo (R$)</span><input type="number" inputmode="decimal" min="0" step="50" data-acao="meta-gasto-total" value="${estado.metas.gastoTotal || ''}" placeholder="Sem limite"></label>
      ${estado.metas.gastoTotal ? barraMeta('Gasto até agora', r.gastos || 0, estado.metas.gastoTotal, (() => { const x = ((r.gastos || 0) / estado.metas.gastoTotal) * 100; return x >= 100 ? 'estouro' : x >= estado.ajustes.avisoLimite ? 'aviso' : 'ok'; })()) : ''}
    </div>
    <h2>Minhas metas</h2>
    <p class="suave peq">Junte as categorias que quiser: "no máximo R$ 600 em Comer fora e Beleza" ou "pelo menos R$ 300 em Poupança".</p>
    ${estado.metas.personalizadas.map((m) => {
      const { atual, pct } = p ? progressoMeta(m, noPeriodo(estado.lancamentos, p), estado.categorias) : { atual: 0, pct: 0 };
      return `<div class="cartao"><div class="cat-linha"><b>${e(m.nome)}</b><button class="btn sec peq" data-acao="meta-editar" data-id="${e(m.id)}">Editar</button></div>
        <p class="suave peq" style="margin-top:4px">${e(textoMeta(m))}</p>
        ${m.valor ? barraMeta('Neste período', atual, m.valor, situacaoMeta(m, pct, estado.ajustes.avisoLimite), m.tipo === 'minimo') : ''}</div>`;
    }).join('')}
    <button class="btn bloco sec" data-acao="meta-nova" style="margin-bottom:12px">+ Nova meta</button>
    <h2>Limite por categoria</h2>
    <p class="suave peq">Aviso amarelo em ${estado.ajustes.avisoLimite}% e vermelho em 100%. Deixe em branco para não ter limite.</p>
    ${gastos.map((c) => {
      const lim = estado.metas.limites?.[c.nome] || 0;
      const g = r.porCategoria.get(c.nome) || 0;
      const pct = lim ? (g / lim) * 100 : 0;
      return `<div class="cartao"><div class="cat-linha"><b>${e(rotuloCat(c.nome))}</b><span>${moeda(g)}</span></div>
        <input type="number" inputmode="decimal" min="0" step="10" data-acao="limite" data-cat="${e(c.nome)}" value="${lim || ''}" placeholder="Sem limite" style="margin-top:8px">
        ${lim ? `<div class="${classeTrilho(pct, estado.ajustes.avisoLimite)}"><div style="width:${Math.min(100, pct)}%"></div></div><p class="suave peq">${Math.round(pct)}% do limite${pct >= 100 ? ' · passou!' : pct >= estado.ajustes.avisoLimite ? ' · atenção' : ''}</p>` : ''}
      </div>`;
    }).join('')}`;
}

// ---------- Exportar ----------
export function telaExportar() {
  const { p } = periodoAtual();
  if (!p) return `<h1>Exportar</h1>${semDados()}`;
  return `<h1>Exportar</h1>
    <p class="suave">Gera uma página com os números do período escolhido, congelados como estão agora. Dá para mandar por WhatsApp, e-mail ou salvar no iCloud. Quem recebe abre no navegador, sem precisar do app.</p>
    ${seletorPeriodo()}
    <div class="cartao"><label class="check"><input type="checkbox" data-acao="export-lista" ${ui.exportLista !== false ? 'checked' : ''}> <span>Incluir a lista de lançamentos</span></label></div>
    <div class="linha-botoes"><button class="btn sec" data-acao="export-ver">Ver prévia</button><button class="btn" data-acao="export-enviar">Compartilhar</button></div>`;
}

export function htmlExportacao() {
  const { p } = periodoAtual();
  const doPeriodo = noPeriodo(estado.lancamentos, p);
  return { p, html: gerarHtmlResumo({ periodo: p, resumo: resumoDe(doPeriodo), acento: corDestaque(estado.ajustes), lancamentos: doPeriodo, incluirLancamentos: ui.exportLista !== false }) };
}

export function verExportacao() {
  const { html } = htmlExportacao();
  abrirDialogo(`<div class="previa"><iframe sandbox title="Prévia"></iframe></div><button class="btn bloco" data-valor="ok" style="margin-top:12px">Fechar</button>`, (d) => {
    d.querySelector('iframe').srcdoc = html;
  });
}

export async function enviarExportacao() {
  const { p, html } = htmlExportacao();
  const nome = `resumo-${p.id.replace(/[^\w-]/g, '')}.html`;
  await compartilharArquivo(html, nome, 'text/html');
}

// ---------- Ajustes ----------
export function telaAjustes() {
  const persist = ui.persistente == null ? '' : ui.persistente ? 'Armazenamento persistente ativado.' : 'O Safari não garantiu armazenamento persistente: mantenha os backups em dia.';
  return `<h1>Ajustes</h1>
    ${estado.demo ? '' : `<p class="suave peq">Seus dados ficam só neste aparelho. ${persist}</p>`}
${telaPersonalizar()}
    <h2>Mês</h2>
    <div class="cartao">
      <label class="check"><input type="radio" name="modo" value="calendario" data-acao="modo" ${estado.ajustes.modoMes !== 'salario' ? 'checked' : ''}> <span>Mês do calendário (dia 1 ao fim do mês)</span></label>
      <label class="check"><input type="radio" name="modo" value="salario" data-acao="modo" ${estado.ajustes.modoMes === 'salario' ? 'checked' : ''}> <span>Mês de salário (de um pagamento até o próximo)</span></label>
    </div>
    <h2>Backup</h2>
    <div class="cartao">
      <p class="suave peq">Último backup: ${estado.ultimoBackup ? new Date(estado.ultimoBackup).toLocaleDateString('pt-BR') : 'nunca'}. No iPhone, escolha "Salvar em Arquivos" e depois iCloud Drive.</p>
      <div class="linha-botoes"><button class="btn" data-acao="backup">Fazer backup</button><button class="btn sec" data-acao="restaurar">Restaurar</button></div>
    </div>
    <button class="btn bloco sec" data-acao="importar" style="margin-bottom:12px">Importar extrato</button>
    <h2>Regras de categoria</h2>
    <p class="suave peq">A primeira regra que bater vence, então a ordem importa: use as setas para subir ou descer. Toque numa regra para mudar onde ela procura, se vale só para entradas ou saídas e a faixa de valor.</p>
    <div class="cartao">
      <div style="display:flex;gap:8px"><input type="text" placeholder="Palavra (ex.: nome da loja)" data-nova-palavra style="flex:1.3"><select data-nova-cat style="flex:1">${opcoesCategorias(estado.categorias)}</select></div>
      <div class="linha-botoes" style="margin-top:8px"><button class="btn peq" data-acao="add-regra">Adicionar regra</button><button class="btn sec peq" data-acao="regra-nova">Com mais opções…</button></div>
    </div>
    <div class="lista">${estado.regras.map((r, i) => `<div class="regra"><button class="meio texto-regra" data-acao="regra-editar" data-i="${i}">“${e(r.palavra)}” → <b>${e(rotuloCat(r.categoria))}</b>${detalheRegra(r) ? `<span class="det">${e(detalheRegra(r))}</span>` : ''}</button>
      <button class="seta" data-acao="regra-subir" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir regra">↑</button><button class="seta" data-acao="regra-descer" data-i="${i}" ${i === estado.regras.length - 1 ? 'disabled' : ''} aria-label="Descer regra">↓</button><button class="x" data-acao="del-regra" data-i="${i}" aria-label="Apagar regra">×</button></div>`).join('')}</div>
    <h2>Categorias</h2>
    <p class="suave peq">Toque numa categoria para mudar o nome, o ícone ou o tipo. Apagar uma categoria leva os lançamentos dela de volta às regras (ou para ${e(OUTROS)}).</p>
    <div class="lista">${estado.categorias.map((c, i) => `<div class="regra"><button class="meio texto-regra" data-acao="ren-cat" data-i="${i}">${e(rotuloCat(c.nome))} <span class="etq">${c.tipo}</span></button>
      <button class="lapis" data-acao="ren-cat" data-i="${i}" aria-label="Editar ${e(c.nome)}">✎</button>${c.nome === OUTROS ? '<span style="width:40px;flex:none"></span>' : `<button class="x" data-acao="del-cat" data-i="${i}" aria-label="Apagar ${e(c.nome)}">×</button>`}</div>`).join('')}</div>
    <div class="cartao" style="margin-top:12px"><div style="display:flex;gap:8px"><input type="text" placeholder="Ícone" data-novo-icone maxlength="4" style="width:4.2em;flex:none;text-align:center" aria-label="Ícone (emoji, opcional)"><input type="text" placeholder="Nova categoria" data-nova-categoria maxlength="40"></div>
      <div style="display:flex;gap:8px;margin-top:8px"><select data-novo-tipo aria-label="Tipo da nova categoria">${['gasto', 'renda', 'investimento'].map((t) => `<option>${t}</option>`).join('')}</select><button class="btn peq" data-acao="add-cat">Criar</button></div></div>
    <h2>Zona de perigo</h2>
    <button class="btn bloco perigo" data-acao="apagar">Apagar tudo deste aparelho</button>
    <p class="suave peq" style="margin-top:16px">Controle de Gastos · sem analytics, sem anúncios, sem internet.</p>`;
}

function opcoes(nome, atual, lista) {
  return `<div class="opcoes" role="radiogroup">${lista.map(([v, rotulo]) => `<label><input type="radio" name="${nome}" value="${e(v)}" data-acao="ajuste" data-campo="${nome}" ${String(atual) === String(v) ? 'checked' : ''}><span>${e(rotulo)}</span></label>`).join('')}</div>`;
}

function telaPersonalizar() {
  const a = estado.ajustes;
  const rendas = estado.categorias.filter((c) => c.tipo === 'renda');
  if (!rendas.some((c) => c.nome === a.categoriaSalario)) rendas.unshift({ nome: a.categoriaSalario });
  const ocultas = new Set(a.abasOcultas);
  return `<h2>Personalizar</h2>
    <div class="cartao">
      <p class="sub-titulo">Tema</p>
      ${opcoes('tema', a.tema, [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']])}
      <p class="sub-titulo">Cor de destaque</p>
      <div class="cores" role="radiogroup">${Object.entries(CORES).map(([id, c]) => `<label><input type="radio" name="cor" value="${id}" data-acao="ajuste" data-campo="cor" ${a.cor === id ? 'checked' : ''}><i style="--c:${c.claro}"></i>${e(c.rotulo)}</label>`).join('')}</div>
      <p class="sub-titulo">Tamanho da letra</p>
      ${opcoes('letra', a.letra, [['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']])}
    </div>
    <div class="cartao">
      <label class="campo"><span>Abrir o app em</span><select data-acao="ajuste" data-campo="abaInicial">${ABAS_INFO.filter(([id]) => !ocultas.has(id)).map(([id, nome]) => `<option value="${id}" ${a.abaInicial === id ? 'selected' : ''}>${e(nome)}</option>`).join('')}</select></label>
      <p class="sub-titulo">Abas na barra de baixo</p>
      ${ABAS_INFO.filter(([id]) => id !== 'ajustes').map(([id, nome]) => `<label class="check"><input type="checkbox" data-acao="aba-visivel" data-aba="${id}" ${ocultas.has(id) ? '' : 'checked'}> <span>${e(nome)}</span></label>`).join('')}
      <p class="suave peq">Ajustes sempre aparece.</p>
    </div>
    <div class="cartao">
      <label class="campo"><span>Categoria que conta como salário</span><select data-acao="ajuste" data-campo="categoriaSalario">${rendas.map((c) => `<option ${c.nome === a.categoriaSalario ? 'selected' : ''}>${e(c.nome)}</option>`).join('')}</select></label>
      <p class="sub-titulo">Comparar com a média de</p>
      ${opcoes('mesesMedia', a.mesesMedia, OPCOES_MEDIA.map((n) => [n, `${n} meses`]))}
      <p class="sub-titulo">Avisar quando o limite chegar a</p>
      ${opcoes('avisoLimite', a.avisoLimite, OPCOES_AVISO.map((n) => [n, `${n}%`]))}
    </div>`;
}

export async function renomear(i) {
  const c = estado.categorias[i];
  if (!c) return false;
  const { dialogo, resposta } = abrirDialogo(`<h2>Editar categoria</h2>
    <label class="campo"><span>Nome</span><input type="text" name="nome" maxlength="40" value="${e(c.nome)}" ${c.nome === OUTROS ? 'disabled' : ''}></label>
    <label class="campo"><span>Ícone (um emoji, opcional)</span><input type="text" name="icone" maxlength="4" value="${e(c.icone || '')}" placeholder="ex.: 🛒"></label>
    <label class="campo"><span>Tipo</span><select name="tipo">${['gasto', 'renda', 'investimento'].map((t) => `<option ${c.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <p class="suave peq">Lançamentos, regras, limites e metas passam para o novo nome. Se já existir uma categoria com esse nome, as duas viram uma só.</p>
    <div class="linha-botoes"><button class="btn sec" data-valor="cancelar">Cancelar</button><button class="btn" data-valor="salvar">Salvar</button></div>`, (d) => { if (c.nome !== OUTROS) d.querySelector('[name=nome]').select(); });
  if ((await resposta) !== 'salvar') return false;
  const icone = dialogo.querySelector('[name=icone]').value.trim();
  const novo = dialogo.querySelector('[name=nome]').value.trim();
  const antigo = c.nome;
  if (icone) c.icone = icone; else delete c.icone;
  c.tipo = dialogo.querySelector('[name=tipo]').value;
  if (novo && novo !== antigo) {
    renomearCategoria(estado, antigo, novo);
    if (ui.filtroCategoria === antigo) ui.filtroCategoria = '';
  }
  await salvarLancamentos();
  await salvarConfig();
  return true;
}

export async function apagar(i) {
  const c = estado.categorias[i];
  if (!c) return false;
  const n = estado.lancamentos.filter((l) => l.categoria === c.nome).length;
  const ok = await confirmar(`Apagar “${c.nome}”?`, `${n ? `${n} lançamento${n > 1 ? 's' : ''} volta${n > 1 ? 'm' : ''} para as regras ou para ${OUTROS}. ` : ''}As regras e o limite desta categoria também somem.`, 'Apagar', true);
  if (!ok) return false;
  const afetados = apagarCategoria(estado, c.nome);
  if (!afetados) return false;
  if (afetados.length) await salvarLancamentos(afetados);
  await salvarConfig();
  return true;
}

function detalheRegra(r) {
  const partes = [];
  if (r.campo && r.campo !== 'qualquer') partes.push(CAMPOS_REGRA[r.campo].toLowerCase());
  if (r.exata) partes.push('texto exato');
  if (r.sentido && r.sentido !== 'todos') partes.push(SENTIDOS_REGRA[r.sentido].toLowerCase());
  if (Number(r.min) > 0 && Number(r.max) > 0) partes.push(`de ${moeda(r.min)} a ${moeda(r.max)}`);
  else if (Number(r.min) > 0) partes.push(`a partir de ${moeda(r.min)}`);
  else if (Number(r.max) > 0) partes.push(`até ${moeda(r.max)}`);
  return partes.join(' · ');
}

// Cria ou edita uma regra com todas as opções. i = null para criar.
export async function editarRegra(i) {
  const r = i == null ? { palavra: '', categoria: estado.categorias[0]?.nome || OUTROS } : estado.regras[i];
  if (!r) return false;
  const sel = (nome, atual, mapa) => `<select name="${nome}">${Object.entries(mapa).map(([v, t]) => `<option value="${v}" ${atual === v ? 'selected' : ''}>${e(t)}</option>`).join('')}</select>`;
  const { dialogo, resposta } = abrirDialogo(`<h2>${i == null ? 'Nova regra' : 'Editar regra'}</h2>
    <label class="campo"><span>Quando contiver</span><input type="text" name="palavra" value="${e(r.palavra)}" placeholder="ex.: nome da loja"></label>
    <label class="campo"><span>Vai para a categoria</span><select name="categoria">${opcoesCategorias(estado.categorias, r.categoria)}</select></label>
    <label class="campo"><span>Procurar em</span>${sel('campo', r.campo || 'qualquer', CAMPOS_REGRA)}</label>
    <label class="check"><input type="checkbox" name="exata" ${r.exata ? 'checked' : ''}> <span>O texto tem que ser exatamente esse</span></label>
    <label class="campo"><span>Vale para</span>${sel('sentido', r.sentido || 'todos', SENTIDOS_REGRA)}</label>
    <div style="display:flex;gap:8px"><label class="campo" style="flex:1"><span>Valor mínimo (R$)</span><input type="number" inputmode="decimal" min="0" name="min" value="${Number(r.min) || ''}" placeholder="Qualquer"></label>
    <label class="campo" style="flex:1"><span>Valor máximo (R$)</span><input type="number" inputmode="decimal" min="0" name="max" value="${Number(r.max) || ''}" placeholder="Qualquer"></label></div>
    <p class="suave peq" data-contagem></p>
    <div class="linha-botoes"><button class="btn sec" data-valor="cancelar">Cancelar</button><button class="btn" data-valor="salvar">Salvar</button></div>`, (d) => {
    const contar = () => {
      const x = lerRegra(d);
      const n = x.palavra ? estado.lancamentos.filter((l) => regraBate(l, x)).length : 0;
      d.querySelector('[data-contagem]').textContent = x.palavra ? `Bate com ${n} lançamento${n === 1 ? '' : 's'} já importado${n === 1 ? '' : 's'}.` : '';
    };
    d.addEventListener('input', contar);
    d.addEventListener('change', contar);
    contar();
  });
  if ((await resposta) !== 'salvar') return false;
  const nova = lerRegra(dialogo);
  if (!nova.palavra) return false;
  if (i == null) estado.regras.unshift(nova); else estado.regras[i] = nova;
  await salvarConfig();
  await reaplicarRegras();
  return true;
}

function lerRegra(d) {
  const v = (n) => d.querySelector(`[name=${n}]`);
  const r = { palavra: v('palavra').value.trim(), categoria: v('categoria').value };
  if (v('campo').value !== 'qualquer') r.campo = v('campo').value;
  if (v('sentido').value !== 'todos') r.sentido = v('sentido').value;
  if (v('exata').checked) r.exata = true;
  if (Number(v('min').value) > 0) r.min = Number(v('min').value);
  if (Number(v('max').value) > 0) r.max = Number(v('max').value);
  return r;
}

export async function moverRegra(i, passo) {
  const j = i + passo;
  if (j < 0 || j >= estado.regras.length) return false;
  [estado.regras[i], estado.regras[j]] = [estado.regras[j], estado.regras[i]];
  await salvarConfig();
  await reaplicarRegras();
  return true;
}

// Cria ou edita uma meta própria. id = null para criar.
export async function editarMeta(id) {
  const lista = estado.metas.personalizadas;
  const m = id ? lista.find((x) => x.id === id) : { nome: '', tipo: 'maximo', categorias: [], valor: 0 };
  if (!m) return false;
  const { dialogo, resposta } = abrirDialogo(`<h2>${id ? 'Editar meta' : 'Nova meta'}</h2>
    <label class="campo"><span>Nome</span><input type="text" name="nome" maxlength="40" value="${e(m.nome)}" placeholder="ex.: Lazer do mês"></label>
    <div class="opcoes" style="margin-bottom:12px"><label><input type="radio" name="tipo" value="maximo" ${m.tipo !== 'minimo' ? 'checked' : ''}><span>No máximo</span></label><label><input type="radio" name="tipo" value="minimo" ${m.tipo === 'minimo' ? 'checked' : ''}><span>Pelo menos</span></label></div>
    <label class="campo"><span>Valor por período (R$)</span><input type="number" inputmode="decimal" min="0" step="10" name="valor" value="${m.valor || ''}"></label>
    <p class="sub-titulo">Categorias que contam</p>
    <div class="lista-checks">${estado.categorias.map((c) => `<label class="check"><input type="checkbox" name="cat" value="${e(c.nome)}" ${m.categorias.includes(c.nome) ? 'checked' : ''}> <span>${e(rotuloCat(c.nome))} <span class="suave peq">${c.tipo}</span></span></label>`).join('')}</div>
    <div class="linha-botoes" style="margin-top:12px">${id ? '<button class="btn perigo" data-valor="apagar">Apagar</button>' : ''}<button class="btn sec" data-valor="cancelar">Cancelar</button><button class="btn" data-valor="salvar">Salvar</button></div>`);
  const r = await resposta;
  if (r === 'apagar') {
    estado.metas.personalizadas = lista.filter((x) => x.id !== id);
    await salvarConfig();
    return true;
  }
  if (r !== 'salvar') return false;
  const nova = {
    id: id || novoId(),
    nome: dialogo.querySelector('[name=nome]').value.trim() || 'Meta',
    tipo: dialogo.querySelector('[name=tipo]:checked')?.value === 'minimo' ? 'minimo' : 'maximo',
    valor: Number(dialogo.querySelector('[name=valor]').value) || 0,
    categorias: [...dialogo.querySelectorAll('[name=cat]:checked')].map((x) => x.value),
  };
  if (id) Object.assign(m, nova); else lista.push(nova);
  await salvarConfig();
  return true;
}

export { importarExtrato, exportarBackup, importarBackup, confirmar, avisar };
