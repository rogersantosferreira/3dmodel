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

function sombra(obj) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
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
  g.add(cilindroX(aco, 0.0145, 1.31, 0));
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
