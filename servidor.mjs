// Servidor estático mínimo.
//   npm start        -> serve o projeto (desenvolvimento)
//   npm run preview  -> serve a pasta dist/ (resultado do build)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? '.');
const PORTA = Number(process.env.PORT) || 5173;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

http
  .createServer((req, res) => {
    let caminho;
    try {
      caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      res.writeHead(400).end('Requisição inválida');
      return;
    }
    if (caminho.endsWith('/')) caminho += 'index.html';
    const arquivo = path.resolve(RAIZ, '.' + caminho);
    if (arquivo !== RAIZ && !arquivo.startsWith(RAIZ + path.sep)) {
      res.writeHead(403).end('Acesso negado');
      return;
    }
    fs.readFile(arquivo, (erro, dados) => {
      if (erro) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
        return;
      }
      res.writeHead(200, {
        'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(dados);
    });
  })
  .listen(PORTA, '127.0.0.1', () => {
    console.log(`Servindo ${RAIZ} em http://localhost:${PORTA}`);
  });
