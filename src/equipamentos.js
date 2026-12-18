// Equipamentos de academia construídos com geometria simples (sem arquivos externos).
// Todas as medidas em metros.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const aco = new THREE.MeshStandardMaterial({ color: 0xc3cbd4, metalness: 0.9, roughness: 0.28 });
const estrutura = new THREE.MeshStandardMaterial({ color: 0x2b3440, metalness: 0.5, roughness: 0.5 });
const estofado = new THREE.MeshStandardMaterial({ color: 0x1b2129, metalness: 0, roughness: 0.75 });
const borracha = new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: 0, roughness: 0.85 });
const destaque = new THREE.MeshStandardMaterial({ color: 0x0d7a8c, metalness: 0.1, roughness: 0.55 });

/** Material das faixas coloridas das anilhas, para a cena aplicar a cor do tema. */
export const materialDestaque = destaque;

/** Materiais metálicos, que recebem o mapa de reflexos da cena. */
export const materiaisMetal = [aco, estrutura];

const temTela = typeof document !== 'undefined'; // texturas desenhadas na hora precisam de um navegador

/** Aço da barra com o recartilhado (a textura áspera onde as mãos seguram) e o trecho liso do meio. */
let acoDaBarra = null;
function materialDaBarra() {
  if (acoDaBarra || !temTela) return acoDaBarra ?? aco;
  const tela = document.createElement('canvas');
  tela.width = 64;
  tela.height = 2048; // ao longo dos 1,31 m da barra
  const ctx = tela.getContext('2d');
  ctx.fillStyle = '#787878'; // liso
  ctx.fillRect(0, 0, 64, 2048);
  const trecho = (de, ate) => { // recartilhado em losangos, de 'de' a 'ate' metros a partir do centro
    for (const lado of [1, -1]) {
      const a = 1024 + (lado * de * 2048) / 1.31, b = 1024 + (lado * ate * 2048) / 1.31;
      const y0 = Math.min(a, b), y1 = Math.max(a, b);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y0, 64, y1 - y0); ctx.clip();
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, y0, 64, y1 - y0);
      ctx.strokeStyle = '#3c3c3c'; ctx.lineWidth = 1.4;
      for (let k = -80; k < 2200; k += 5) {
        ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(64, k + 64); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(64, k); ctx.lineTo(0, k + 64); ctx.stroke();
      }
      ctx.restore();
    }
  };
  trecho(0.08, 0.2); // pegada fechada
  trecho(0.23, 0.6); // pegada aberta, com o anel liso de marcação entre as duas
  const textura = new THREE.CanvasTexture(tela);
  textura.wrapS = THREE.RepeatWrapping;
  textura.repeat.set(6, 1);
  acoDaBarra = aco.clone();
  acoDaBarra.bumpMap = textura;
  acoDaBarra.bumpScale = 0.9;
  acoDaBarra.roughnessMap = textura; // onde é recartilhado, brilha menos
  acoDaBarra.roughness = 0.62;
  return acoDaBarra;
}

/** Letreiro com o peso, aplicado nas duas faces da anilha. */
const letreiros = new Map();
function letreiroDaAnilha(quilos) {
  if (!temTela) return null;
  if (!letreiros.has(quilos)) {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 512;
    const ctx = tela.getContext('2d');
    ctx.translate(256, 256);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 5;
    for (const r of [238, 150]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const giro of [0, Math.PI]) { // em cima e embaixo, para ler de qualquer posição
      ctx.save();
      ctx.rotate(giro);
      ctx.font = '700 86px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
      ctx.fillText(String(quilos), 0, -196);
      ctx.font = '600 34px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
      ctx.fillText('KG', 0, -132);
      ctx.restore();
    }
    const textura = new THREE.CanvasTexture(tela);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    letreiros.set(quilos, new THREE.MeshStandardMaterial({ map: textura, transparent: true, depthWrite: false, roughness: 0.5, metalness: 0 }));
  }
  return letreiros.get(quilos);
}
const quilosPorRaio = (raio) => (raio >= 0.22 ? 20 : raio >= 0.185 ? 15 : raio >= 0.16 ? 10 : 5);

function sombra(obj) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.userData.semSombra;
      o.receiveShadow = true;
    }
  });
  return obj;
}

function caixa(material, largura, altura, profundidade, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(largura, altura, profundidade), material);
  m.position.set(x, y, z);
  return m;
}

function cilindroX(material, raio, comprimento, x) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, comprimento, 40), material);
  m.rotation.z = Math.PI / 2;
  m.position.x = x;
  return m;
}

/**
 * Barra olímpica com anilhas. Origem no centro da barra, comprimento ao longo do eixo X.
 * @param {{anilhas?: number[]}} [opcoes] raios das anilhas de cada lado, de dentro para fora
 */
export function criarBarra({ anilhas = [0.225, 0.19] } = {}) {
  const g = new THREE.Group();
  g.name = 'barra';
  g.add(cilindroX(materialDaBarra(), 0.0145, 1.31, 0));
  for (const lado of [1, -1]) {
    g.add(cilindroX(aco, 0.035, 0.03, lado * 0.67)); // batente
    g.add(cilindroX(aco, 0.025, 0.42, lado * 0.895)); // manga
    let x = 0.685;
    for (const raio of anilhas) {
      const espessura = raio > 0.15 ? 0.045 : 0.035;
      const centro = lado * (x + espessura / 2);
      g.add(cilindroX(borracha, raio, espessura, centro));
      g.add(cilindroX(destaque, raio * 0.62, espessura + 0.004, centro));
      g.add(cilindroX(aco, 0.05, espessura + 0.008, centro));
      const letreiro = letreiroDaAnilha(quilosPorRaio(raio));
      if (letreiro) {
        for (const face of [1, -1]) {
          const disco = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.615, 48), letreiro);
          disco.position.x = centro + face * (espessura / 2 + 0.0028);
          disco.rotation.y = (face * Math.PI) / 2;
          disco.userData.semSombra = true;
          g.add(disco);
        }
      }
      x += espessura + 0.004;
    }
    g.add(cilindroX(estrutura, 0.04, 0.04, lado * (x + 0.022))); // presilha
  }
  return sombra(g);
}

/** Halter. Origem no centro do pegador, comprimento ao longo do eixo X. */
export function criarHalter({ raio = 0.05 } = {}) {
  const g = new THREE.Group();
  g.name = 'halter';
  g.add(cilindroX(aco, 0.0145, 0.2, 0));
  for (const lado of [1, -1]) {
    g.add(cilindroX(borracha, raio, 0.05, lado * 0.095));
    g.add(cilindroX(destaque, raio * 0.6, 0.054, lado * 0.095));
  }
  return sombra(g);
}

/** Colchonete. Origem no chão, no centro; comprimento ao longo do eixo Z. */
export function criarColchonete({ largura = 0.66, comprimento = 1.9 } = {}) {
  const tapete = new THREE.Mesh(new RoundedBoxGeometry(largura, 0.012, comprimento, 3, 0.005), estofado);
  tapete.name = 'colchonete';
  tapete.position.y = 0.006;
  tapete.receiveShadow = true;
  return tapete;
}

/**
 * Banco reto. Origem no chão, sob o centro do estofado; comprimento ao longo do eixo Z.
 * `altura` é a altura da superfície do estofado.
 */
export function criarBanco({ altura = 0.43, comprimento = 1.22, largura = 0.29 } = {}) {
  const g = new THREE.Group();
  g.name = 'banco';
  const espessura = 0.07;
  const pad = new THREE.Mesh(new RoundedBoxGeometry(largura, espessura, comprimento, 4, 0.022), estofado);
  pad.position.y = altura - espessura / 2;
  g.add(pad);
  const base = altura - espessura;
  g.add(caixa(estrutura, 0.06, 0.05, comprimento * 0.86, 0, base - 0.025, 0)); // longarina
  for (const z of [-comprimento * 0.36, comprimento * 0.36]) {
    g.add(caixa(estrutura, 0.05, base - 0.05, 0.05, 0, (base - 0.05) / 2, z)); // coluna
    g.add(caixa(estrutura, 0.46, 0.04, 0.06, 0, 0.02, z)); // pé
  }
  return sombra(g);
}

/**
 * Suporte da barra do supino: duas colunas com ganchos. Origem no chão, entre as colunas.
 * `alturaGancho` é a altura em que a barra descansa.
 */
export function criarSuporte({ alturaGancho = 1.0, largura = 1.12 } = {}) {
  const g = new THREE.Group();
  g.name = 'suporte';
  const topo = alturaGancho + 0.1;
  for (const lado of [1, -1]) {
    const x = (lado * largura) / 2;
    g.add(caixa(estrutura, 0.05, topo, 0.05, x, topo / 2, 0));
    g.add(caixa(estrutura, 0.05, 0.02, 0.07, x, alturaGancho - 0.025, 0.06)); // gancho
    g.add(caixa(estrutura, 0.05, 0.05, 0.012, x, alturaGancho + 0.005, 0.1)); // trava do gancho
    g.add(caixa(estrutura, 0.06, 0.04, 0.5, x, 0.02, 0.12)); // sapata
  }
  g.add(caixa(estrutura, largura, 0.04, 0.05, 0, 0.02, 0));
  return sombra(g);
}
