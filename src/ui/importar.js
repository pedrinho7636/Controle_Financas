// Importação do .xlsx (pelo app Arquivos do iPhone) e backup.

import { estado, salvarLancamentos, salvarConfig, garantirCategoria } from '../estado.js';
import { lerXlsx } from '../xlsx-lite.js';
import { lerExtrato } from '../extrato.js';
import { aplicarRegras } from '../categorias.js';
import { montarBackup, validarBackup, mesclarBackup } from '../backup.js';
import { compartilharArquivo } from '../compartilhar.js';
import { abrirDialogo, avisar, confirmar, e } from './comum.js';
import { dataBR, hojeISO } from '../texto.js';

function escolherArquivo(accept) {
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => ok(input.files[0] || null));
    input.click();
  });
}

export async function importarExtrato(aoTerminar) {
  const arquivo = await escolherArquivo('.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (!arquivo) return;
  let lidos;
  try {
    lidos = lerExtrato(await lerXlsx(await arquivo.arrayBuffer()));
  } catch (err) {
    await avisar('Não consegui ler o arquivo', err.message);
    return;
  }
  aplicarRegras(lidos, estado.regras);
  const existentes = new Set(estado.lancamentos.map((l) => l.chave));
  const novos = lidos.filter((l) => !existentes.has(l.chave));
  const datas = lidos.map((l) => l.data).sort();
  const { resposta } = abrirDialogo(`<h2>Prévia da importação</h2>
    <p>${lidos.length} lançamentos no arquivo${datas.length ? `, de ${dataBR(datas[0])} a ${dataBR(datas.at(-1))}` : ''}.</p>
    <div class="grade"><div class="kpi"><span>Novos</span><b class="pos">${novos.length}</b></div>
    <div class="kpi"><span>Já existiam</span><b>${lidos.length - novos.length}</b></div></div>
    <div class="linha-botoes"><button class="btn sec" data-valor="nao">Cancelar</button>
    <button class="btn" data-valor="sim" ${novos.length ? '' : 'disabled'}>Salvar ${novos.length} novos</button></div>`);
  if ((await resposta) !== 'sim') return;
  for (const l of novos) garantirCategoria(l.categoria);
  estado.lancamentos.push(...novos);
  await salvarLancamentos(novos);
  await salvarConfig();
  aoTerminar?.();
  // O Safari pode apagar dados de sites pouco usados: oferecer backup logo após importar.
  const querBackup = await confirmar('Importação concluída', `${novos.length} lançamentos salvos. Quer guardar um backup agora no iCloud Drive?`, 'Fazer backup');
  if (querBackup) await exportarBackup(aoTerminar);
}

export async function exportarBackup(aoTerminar) {
  const json = JSON.stringify(montarBackup(estado));
  const r = await compartilharArquivo(json, `backup-${hojeISO()}.json`, 'application/json');
  if (r !== 'cancelado') {
    estado.ultimoBackup = new Date().toISOString();
    await salvarConfig();
    aoTerminar?.();
  }
}

export async function importarBackup(aoTerminar) {
  const arquivo = await escolherArquivo('.json,application/json');
  if (!arquivo) return;
  try {
    const b = validarBackup(JSON.parse(await arquivo.text()));
    const m = mesclarBackup(estado, b);
    const novos = m.lancamentos.length - estado.lancamentos.length;
    if (!(await confirmar('Restaurar backup', `O backup tem ${b.lancamentos?.length || 0} lançamentos (${Math.max(0, novos)} novos) e ${b.regras?.length || 0} regras. Juntar com os dados deste aparelho?`, 'Juntar'))) return;
    Object.assign(estado, m);
    await salvarLancamentos();
    await salvarConfig();
    aoTerminar?.();
    await avisar('Backup restaurado', 'Os dados foram juntados aos deste aparelho.');
  } catch (err) {
    await avisar('Não consegui ler o backup', err.message);
  }
}

export { e };
