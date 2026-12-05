// Gera mockup/controle-gastos-demo.html: o app inteiro num só arquivo, em modo
// demonstração (dados fictícios, nada é salvo). Serve para avaliar o visual.
import { build } from 'vite';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const saida = 'mockup-dist';
await build({ mode: 'demo', base: './', logLevel: 'warn', build: { outDir: saida, emptyOutDir: true, assetsInlineLimit: 1e9, modulePreload: false } });
let html = await readFile(join(saida, 'index.html'), 'utf8');
html = html
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/, '')
  .replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\s*/g, '');
for (const m of [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g)]) {
  const css = await readFile(join(saida, m[1]), 'utf8');
  html = html.replace(m[0], () => `<style>${css}</style>`);
}
for (const m of [...html.matchAll(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g)]) {
  const js = (await readFile(join(saida, m[1]), 'utf8')).replace(/<\/script/gi, '<\\/script');
  html = html.replace(m[0], '');
  html = html.replace('</body>', () => `<script type="module">${js}</script></body>`);
}
await mkdir('mockup', { recursive: true });
await writeFile('mockup/controle-gastos-demo.html', html);
await rm(saida, { recursive: true });
console.log('Mockup gerado em mockup/controle-gastos-demo.html');
