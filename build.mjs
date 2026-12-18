// Gera a versão estática do visualizador na pasta dist/.
//
//   npm run build        -> dist/index.html + dist/app.js + dist/assets/  (para hospedar: GitHub Pages, Netlify, etc.)
//   npm run build:unico  -> dist/visualizador.html, um arquivo só (abre com dois cliques; só o manequim,
//                           porque os modelos homem e mulher são arquivos à parte)
//
// Nos dois casos o three.js entra no pacote: a página não depende mais do CDN.

import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(raiz, 'dist');
const unico = process.argv.includes('--unico');

const resultado = await build({
  absWorkingDir: raiz,
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2020',
  write: false,
  logLevel: 'warning',
});
const codigo = resultado.outputFiles[0].text;

let html = await fs.readFile(path.join(raiz, 'index.html'), 'utf8');
const semMapa = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
const ENTRADA = '<script type="module" src="./src/main.js"></script>';
if (semMapa === html || !html.includes(ENTRADA)) {
  throw new Error('index.html mudou: não achei o importmap ou a tag do src/main.js para substituir.');
}

await fs.mkdir(dist, { recursive: true });

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
if (unico) {
  // "</script" e "<!--" dentro do código fechariam ou confundiriam a tag <script> que o envolve
  const seguro = codigo.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  html = semMapa.replace(ENTRADA, () => `<script>${seguro}</script>`);
  await fs.writeFile(path.join(dist, 'visualizador.html'), html);
  console.log(`dist/visualizador.html  ${kb(Buffer.byteLength(html))}  (arquivo único, abre direto do disco)`);
} else {
  html = semMapa.replace(ENTRADA, '<script src="./app.js"></script>');
  await fs.writeFile(path.join(dist, 'index.html'), html);
  await fs.writeFile(path.join(dist, 'app.js'), codigo);
  // modelos 3D (homem, mulher) e a licença deles
  await fs.cp(path.join(raiz, 'assets'), path.join(dist, 'assets'), { recursive: true });
  console.log(`dist/index.html  ${kb(Buffer.byteLength(html))}`);
  console.log(`dist/app.js      ${kb(Buffer.byteLength(codigo))}`);
  for (const nome of await fs.readdir(path.join(dist, 'assets', 'modelos'))) {
    const { size } = await fs.stat(path.join(dist, 'assets', 'modelos', nome));
    console.log(`dist/assets/modelos/${nome}  ${kb(size)}`);
  }
  console.log('Pronto para hospedar: publique o conteúdo de dist/.');
}
