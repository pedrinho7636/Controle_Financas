// Leitor mínimo de .xlsx, sem dependências e sem rede.
// Um .xlsx é um ZIP com XMLs dentro. Lemos só a primeira planilha e devolvemos
// uma matriz de linhas: rows[i][j] = string | number | null.
// A descompactação usa DecompressionStream, presente no Safari 16.4+ e no Node 18+.

const td = new TextDecoder('utf-8');

function u16(v, o) { return v.getUint16(o, true); }
function u32(v, o) { return v.getUint32(o, true); }

function listarZip(buf) {
  const v = new DataView(buf);
  // Procura o "End of central directory" (assinatura 0x06054b50) a partir do fim.
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (u32(v, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Arquivo não é um .xlsx válido.');
  const total = u16(v, eocd + 10);
  let p = u32(v, eocd + 16);
  const entradas = new Map();
  for (let n = 0; n < total; n++) {
    if (u32(v, p) !== 0x02014b50) throw new Error('ZIP corrompido.');
    const metodo = u16(v, p + 10);
    const tamComp = u32(v, p + 20);
    const lenNome = u16(v, p + 28);
    const lenExtra = u16(v, p + 30);
    const lenCom = u16(v, p + 32);
    const offLocal = u32(v, p + 42);
    const nome = td.decode(new Uint8Array(buf, p + 46, lenNome));
    entradas.set(nome, { metodo, tamComp, offLocal });
    p += 46 + lenNome + lenExtra + lenCom;
  }
  return entradas;
}

async function lerEntrada(buf, e) {
  const v = new DataView(buf);
  const ini = e.offLocal + 30 + u16(v, e.offLocal + 26) + u16(v, e.offLocal + 28);
  const dados = new Uint8Array(buf, ini, e.tamComp);
  if (e.metodo === 0) return td.decode(dados);
  if (e.metodo !== 8) throw new Error('Compressão não suportada no .xlsx.');
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([dados]).stream().pipeThrough(ds);
  return td.decode(await new Response(stream).arrayBuffer());
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function decodificarXml(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, c) => {
    if (c[0] === '#') return String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10));
    return ENT[c.toLowerCase()];
  });
}

function textoDe(xml) {
  // Junta todos os <t>...</t> (cobre texto simples e rich text).
  let out = '';
  for (const m of xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) out += m[1];
  return decodificarXml(out);
}

function colunaParaIndice(ref) {
  const letras = ref.match(/^[A-Z]+/)[0];
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function attr(tag, nome) {
  const m = tag.match(new RegExp('\\s' + nome + '="([^"]*)"'));
  return m ? decodificarXml(m[1]) : null;
}

function normalizarCaminho(base, alvo) {
  if (alvo.startsWith('/')) return alvo.slice(1);
  const partes = base.split('/').slice(0, -1);
  for (const p of alvo.split('/')) {
    if (p === '..') partes.pop();
    else if (p !== '.') partes.push(p);
  }
  return partes.join('/');
}

export async function lerXlsx(arrayBuffer) {
  const buf = arrayBuffer instanceof ArrayBuffer ? arrayBuffer : arrayBuffer.buffer.slice(arrayBuffer.byteOffset, arrayBuffer.byteOffset + arrayBuffer.byteLength);
  const zip = listarZip(buf);
  const ler = async (nome) => (zip.has(nome) ? lerEntrada(buf, zip.get(nome)) : null);

  // Descobre o caminho da primeira planilha pelo workbook e seus relacionamentos.
  let caminho = 'xl/worksheets/sheet1.xml';
  const wb = await ler('xl/workbook.xml');
  const rels = await ler('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const sheetTag = wb.match(/<(?:\w+:)?sheet\s[^>]*>/);
    const rid = sheetTag && (attr(sheetTag[0], 'r:id') || attr(sheetTag[0], '[\\w]+:id'));
    if (rid) {
      for (const m of rels.matchAll(/<Relationship\s[^>]*>/g)) {
        if (attr(m[0], 'Id') === rid) caminho = normalizarCaminho('xl/workbook.xml', attr(m[0], 'Target'));
      }
    }
  }

  const compartilhadas = [];
  const sst = await ler('xl/sharedStrings.xml');
  if (sst) for (const m of sst.matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)) compartilhadas.push(textoDe(m[1]));

  const sheet = await ler(caminho);
  if (!sheet) throw new Error('Planilha não encontrada no .xlsx.');

  const linhas = [];
  for (const mr of sheet.matchAll(/<(?:\w+:)?row(\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const r = attr(mr[1] || '', 'r');
    const idx = r ? parseInt(r, 10) - 1 : linhas.length;
    const linha = [];
    const corpo = mr[2] || '';
    let col = 0;
    for (const mc of corpo.matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const a = mc[1] || '';
      const ref = attr(a, 'r');
      if (ref) col = colunaParaIndice(ref);
      const tipo = attr(a, 't');
      const inner = mc[2] || '';
      const vm = inner.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/);
      let valor = null;
      if (tipo === 's' && vm) valor = compartilhadas[parseInt(vm[1], 10)] ?? null;
      else if (tipo === 'inlineStr') valor = textoDe(inner);
      else if (tipo === 'str' || tipo === 'e') valor = vm ? decodificarXml(vm[1]) : null;
      else if (tipo === 'b') valor = vm ? vm[1] === '1' : null;
      else if (vm) {
        const n = Number(vm[1]);
        valor = Number.isFinite(n) ? n : decodificarXml(vm[1]);
      }
      linha[col] = valor;
      col++;
    }
    for (let j = 0; j < linha.length; j++) if (linha[j] === undefined) linha[j] = null;
    linhas[idx] = linha;
  }
  for (let i = 0; i < linhas.length; i++) if (!linhas[i]) linhas[i] = [];
  return linhas;
}
