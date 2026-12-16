// As seis abas do app.

import { estado, listaPeriodos, sugestoesRepasse, salvarConfig, salvarLancamentos, reaplicarRegras, garantirCategoria, precisaLembreteBackup } from '../estado.js';
import { noPeriodo } from '../periodo.js';
import { resumir, mediaAnterior } from '../resumo.js';
import { moeda, dataBR, normalizar } from '../texto.js';
import { OUTROS } from '../categorias.js';
import { gerarHtmlResumo } from '../exportar-html.js';
import { compartilharArquivo } from '../compartilhar.js';
import { abrirDialogo, confirmar, avisar, e, classeTrilho, opcoesCategorias } from './comum.js';
import { importarExtrato, exportarBackup, importarBackup } from './importar.js';
import { desenharGraficoCategorias } from './grafico.js';
import { CORES, OPCOES_MEDIA, OPCOES_AVISO, ABAS_INFO, corDestaque, renomearCategoria, apagarCategoria } from '../personalizar.js';

export const ui = { periodoId: null, filtroCategoria: '', busca: '' };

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
    ${alertas.map((a) => `<div class="aviso-banner"><b>${e(a.cat)}</b>: ${a.pct >= 100 ? 'passou do limite' : 'já usou ' + Math.round(a.pct) + '% do limite'} (${moeda(a.gasto)} de ${moeda(a.limite)}).</div>`).join('')}
    ${sug.length ? `<a class="cartao" style="display:block;color:inherit;text-decoration:none" href="#lancamentos"><b>${sug.length} possível${sug.length > 1 ? 'is' : ''} repasse${sug.length > 1 ? 's' : ''}</b><br><span class="suave peq">Toque para conferir em Lançamentos.</span></a>` : ''}
    <button class="btn bloco sec" data-acao="importar">Importar extrato</button>`;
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
    return `<div class="item" style="cursor:default"><div class="meio"><div class="nome">${e(c)}</div><div class="det">média ${moeda(m)} · <span class="${dif > 10 ? 'neg' : dif < -10 ? 'pos' : ''}">${txt}</span></div></div><div class="val">${moeda(atual)}</div></div>`;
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
  desenharGraficoCategorias(document.getElementById('grafico-cat'), r.porCategoria, media, estado.ajustes.mesesMedia);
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
      <div class="meio"><div class="nome">${e(l.contraparte || l.tipo)}</div><div class="det">${e(l.tipo)} · <span class="etq">${e(l.repasse ? 'Repasse' : l.categoria)}</span></div></div>
      <div class="val ${l.valor < 0 ? 'neg' : 'pos'}">${moeda(l.valor)}</div></button>`;
  }
  if (dia) html += '</div>';
  const s = sug[0];
  const sugHtml = s ? `<div class="cartao"><b>Possível repasse</b>${sug.length > 1 ? ` <span class="etq">1 de ${sug.length}</span>` : ''}
    <p class="peq">Recebeu ${moeda(s.recebido.valor)} de ${e(s.recebido.contraparte || s.recebido.tipo)} (${dataBR(s.recebido.data)}) e enviou ${moeda(-s.enviado.valor)} para ${e(s.enviado.contraparte || s.enviado.tipo)} (${dataBR(s.enviado.data)}).</p>
    <div class="linha-botoes"><button class="btn sec peq" data-acao="recusar-par" data-par="${e(s.id)}">Não é</button><button class="btn peq" data-acao="confirmar-par" data-par="${e(s.id)}">É repasse</button></div></div>` : '';
  return `<h1>Lançamentos</h1>${sugHtml}
    <input type="search" placeholder="Buscar" value="${e(ui.busca)}" data-acao="busca" style="margin-bottom:8px">
    <select data-acao="filtro"><option value="">Todas as categorias</option>${estado.categorias.map((c) => `<option ${c.nome === ui.filtroCategoria ? 'selected' : ''}>${e(c.nome)}</option>`).join('')}<option value="__repasse" ${ui.filtroCategoria === '__repasse' ? 'selected' : ''}>Repasses</option></select>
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
  const r = p ? resumoDe(noPeriodo(estado.lancamentos, p)) : { porCategoria: new Map(), investido: 0 };
  const gastos = estado.categorias.filter((c) => c.tipo === 'gasto');
  const meta = estado.metas.investir || 0;
  const pctMeta = meta ? Math.max(0, (r.investido / meta) * 100) : 0;
  return `<h1>Metas</h1>${seletorPeriodo()}
    <div class="cartao">
      <label class="campo"><span>Quanto investir por mês (R$)</span><input type="number" inputmode="decimal" min="0" step="10" data-acao="meta-investir" value="${meta || ''}" placeholder="0"></label>
      ${meta ? `<div class="trilho"><div style="width:${Math.min(100, pctMeta)}%;background:var(--pos)"></div></div><p class="suave peq">${moeda(r.investido)} de ${moeda(meta)} (${Math.round(pctMeta)}%)</p>` : ''}
    </div>
    <h2>Limite por categoria</h2>
    <p class="suave peq">Aviso amarelo em ${estado.ajustes.avisoLimite}% e vermelho em 100%. Deixe em branco para não ter limite.</p>
    ${gastos.map((c) => {
      const lim = estado.metas.limites?.[c.nome] || 0;
      const g = r.porCategoria.get(c.nome) || 0;
      const pct = lim ? (g / lim) * 100 : 0;
      return `<div class="cartao"><div class="cat-linha"><b>${e(c.nome)}</b><span>${moeda(g)}</span></div>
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
    <p class="suave peq">A primeira regra que bater vence. Regras novas entram no topo.</p>
    <div class="cartao">
      <div style="display:flex;gap:8px"><input type="text" placeholder="Palavra (ex.: nome da loja)" data-nova-palavra style="flex:1.3"><select data-nova-cat style="flex:1">${opcoesCategorias(estado.categorias)}</select></div>
      <button class="btn bloco peq" data-acao="add-regra" style="margin-top:8px">Adicionar regra</button>
    </div>
    <div class="lista">${estado.regras.map((r, i) => `<div class="regra"><div class="meio">“${e(r.palavra)}” → <b>${e(r.categoria)}</b></div><button class="x" data-acao="del-regra" data-i="${i}" aria-label="Apagar regra">×</button></div>`).join('')}</div>
    <h2>Categorias</h2>
    <p class="suave peq">Toque no lápis para renomear. Apagar uma categoria leva os lançamentos dela de volta às regras (ou para ${e(OUTROS)}).</p>
    <div class="lista">${estado.categorias.map((c, i) => `<div class="regra cat"><div class="meio">${e(c.nome)}</div><div class="acoes-cat">
      <select class="cat-tipo" data-acao="tipo-cat" data-i="${i}" aria-label="Tipo de ${e(c.nome)}">${['gasto', 'renda', 'investimento'].map((t) => `<option ${c.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      ${c.nome === OUTROS ? '<span style="width:80px;flex:none"></span>' : `<button class="lapis" data-acao="ren-cat" data-i="${i}" aria-label="Renomear ${e(c.nome)}">✎</button><button class="x" data-acao="del-cat" data-i="${i}" aria-label="Apagar ${e(c.nome)}">×</button>`}</div></div>`).join('')}</div>
    <div class="cartao" style="margin-top:12px"><div style="display:flex;gap:8px"><input type="text" placeholder="Nova categoria" data-nova-categoria><button class="btn peq" data-acao="add-cat">Criar</button></div></div>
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
  const { dialogo, resposta } = abrirDialogo(`<h2>Renomear categoria</h2>
    <label class="campo"><span>Novo nome</span><input type="text" name="nome" maxlength="40" value="${e(c.nome)}"></label>
    <p class="suave peq">Lançamentos, regras e limites passam para o novo nome. Se já existir uma categoria com esse nome, as duas viram uma só.</p>
    <div class="linha-botoes"><button class="btn sec" data-valor="cancelar">Cancelar</button><button class="btn" data-valor="salvar">Salvar</button></div>`, (d) => d.querySelector('input').select());
  if ((await resposta) !== 'salvar') return false;
  if (!renomearCategoria(estado, c.nome, dialogo.querySelector('input').value)) return false;
  if (ui.filtroCategoria === c.nome) ui.filtroCategoria = '';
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

export { importarExtrato, exportarBackup, importarBackup, confirmar, avisar };
