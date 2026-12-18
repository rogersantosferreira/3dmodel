// Abre um navegador sem janela para os testes. Usa o Chrome ou o Edge já instalados
// (defina NAVEGADOR com o caminho do executável se ele estiver em outro lugar) e espera
// o visualizador rodando em http://localhost:5173 (npm start), ou no endereço em ENDERECO.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const CANDIDATOS = [
  process.env.NAVEGADOR,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export const ENDERECO = process.env.ENDERECO || 'http://localhost:5173';
export const MODELOS = (process.argv[2] || 'manequim,homem,mulher,musculos').split(',');
export const EXERCICIOS = process.argv[3] ? process.argv[3].split(',') : null;

export async function abrirNavegador() {
  const executavel = CANDIDATOS.find((c) => fs.existsSync(c));
  if (!executavel) throw new Error('Não achei o Chrome nem o Edge. Defina NAVEGADOR com o caminho do executável.');
  return puppeteer.launch({ executablePath: executavel, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
}

/** Abre o visualizador no modelo pedido, pausado, e espera ele ficar pronto. */
export async function abrirModelo(page, modelo, exercicio = '') {
  try {
    await page.goto(`${ENDERECO}/?pausa=1&modelo=${modelo}&x=${Date.now()}${exercicio ? '#' + exercicio : ''}`, { waitUntil: 'load' });
  } catch {
    throw new Error(`Não consegui abrir ${ENDERECO}. Deixe o visualizador rodando (npm start) em outro terminal.`);
  }
  await page.waitForSelector('body.pronto', { timeout: 60000 });
}
