// Peças reaproveitadas pelos exercícios: posturas de base e ângulos de câmera.

import * as THREE from 'three';
import { criarBanco } from '../equipamentos.js';
import { vidaDe, oscila, tensao } from '../vida.js';

export const v = (x, y, z) => new THREE.Vector3(x, y, z);
export const X = v(1, 0, 0);
const Z = v(0, 0, 1);
export const { lerp, clamp } = THREE.MathUtils;

/** Transição suave de 0 a 1 enquanto x vai de `de` até `ate`. */
export function degrau(x, de, ate) {
  const k = clamp((x - de) / (ate - de), 0, 1);
  return k * k * (3 - 2 * k);
}

/** Nome do osso do lado pedido: osso(1, 'Arm') devolve 'LeftArm'. */
export const osso = (lado, nome) => (lado > 0 ? 'Left' : 'Right') + nome;

/**
 * Quanto o ombro sobe para um braço erguido `elevacao` radianos a partir da posição
 * pendurada (0 = braço para baixo, π/2 = horizontal, π = acima da cabeça).
 */
export function ritmoDoOmbro(elevacao) {
  return clamp((elevacao - 0.5) / 2.6, 0, 1) * 0.56;
}

// ---------- De pé ----------

/**
 * Quanto o corpo fica à frente ou atrás da origem. Cada avatar tem os tornozelos em um
 * ponto diferente; somar isto às posições mantém o peso sobre os pés em todos eles.
 */
export const zDosPes = (rig) => rig._pos('LeftFoot').z + 0.02;

/** Apoia os dois pés planos no chão, com os joelhos apontando para as pontas dos pés. */
export function pesNoChao(rig, { afastamento = 0.15, abertura = 0.2, z = rig._pos('LeftFoot').z } = {}) {
  for (const lado of [1, -1]) {
    rig.ikPerna(
      lado,
      v(lado * afastamento, rig.alturaTornozelo, z),
      v(lado * Math.sin(abertura), 0.15, Math.cos(abertura)),
      lado * abertura,
    );
  }
}

/**
 * Coloca o quadril em um ponto e inclina o tronco à frente pela articulação do quadril.
 * @param {{quadril: THREE.Vector3, inclinacao: number, extensao?: number, olhar?: number}} opcoes
 *   quadril: posição, com z medido a partir da linha dos pés (ver zDosPes)
 *   inclinacao: radianos à frente; extensao: abre o peito; olhar: quanto a cabeça compensa a inclinação
 */
export function posicionarTronco(rig, { quadril, inclinacao, extensao = 0, olhar = 0.3 }) {
  // Ninguém fica imóvel de pé: o peso oscila alguns milímetros sobre os pés.
  rig.moverQuadril(v(
    quadril.x + 0.004 * oscila(rig, 0.13, 1),
    quadril.y,
    quadril.z + zDosPes(rig) + 0.003 * oscila(rig, 0.1, 2),
  ));
  rig.girar('Hips', X, inclinacao);
  rig.girar('Hips', Z, 0.005 * oscila(rig, 0.09, 3));
  rig.girar('Spine', X, -extensao);
  rig.girar('Spine1', X, -extensao);
  respirar(rig);
  rig.girar('Neck', X, -olhar * inclinacao);
  rig.girar('Head', X, -olhar * 0.8 * inclinacao + 0.012 * oscila(rig, 0.17, 4));
  rig.girar('Head', v(0, 1, 0), 0.018 * oscila(rig, 0.12, 5));
}

/** Respiração: o peito sobe e os ombros acompanham conforme o ar entra. */
export function respirar(rig) {
  const ar = vidaDe(rig).folego - 0.5;
  rig.girar('Spine1', X, -0.012 * ar);
  rig.girar('Spine2', X, -0.018 * ar);
  for (const lado of [1, -1]) rig.elevarOmbro(lado, 0.03 * ar);
}

// ---------- Contato com as pernas ----------

/**
 * Até onde a frente de um segmento da perna avança (em z) na altura y. O segmento vai
 * de `de` até `ate` (pontos com y e z) e `perfil` diz quanto a carne avança à frente
 * do osso em cada trecho. Devolve -Infinity se o segmento não passa por essa altura.
 * `joelho` diz qual ponta do segmento é o joelho ('de' ou 'ate'): ali a perna é arredondada.
 */
export function frenteDoSegmento(de, ate, perfil, y, joelho) {
  const dy = ate.y - de.y, dz = ate.z - de.z;
  const comprimento = Math.hypot(dy, dz) || 1;
  // direção "para a frente" do segmento: perpendicular ao osso, do lado anterior
  const ny = dz / comprimento, nz = -dy / comprimento;
  const n = perfil.length - 1;
  let frente = -Infinity;
  let y0 = 0, z0 = 0;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const y1 = de.y + dy * s + ny * perfil[i];
    const z1 = de.z + dz * s + nz * perfil[i];
    if (i > 0 && (y - y0) * (y - y1) <= 0) {
      const k = Math.abs(y1 - y0) < 1e-9 ? 0 : (y - y0) / (y1 - y0);
      frente = Math.max(frente, z0 + (z1 - z0) * k);
    }
    y0 = y1;
    z0 = z1;
  }
  // o joelho é arredondado e fica mais saliente quando dobra
  if (joelho) {
    const ponta = joelho === 'de' ? de : ate;
    const raio = (joelho === 'de' ? perfil[0] : perfil[n]) * 1.15;
    const h = y - ponta.y;
    if (Math.abs(h) < raio) frente = Math.max(frente, ponta.z + Math.sqrt(raio * raio - h * h));
  }
  return frente;
}

/** Ponto mais à frente das duas pernas, na pose atual, na altura y. */
export function frenteDasPernas(rig, y) {
  let frente = -Infinity;
  for (const lado of [1, -1]) {
    const quadril = rig.posicaoMundo(osso(lado, 'UpLeg'));
    const joelho = rig.posicaoMundo(osso(lado, 'Leg'));
    const tornozelo = rig.posicaoMundo(osso(lado, 'Foot'));
    frente = Math.max(
      frente,
      frenteDoSegmento(quadril, joelho, rig.medidas.frenteCoxa, y, 'ate'),
      frenteDoSegmento(joelho, tornozelo, rig.medidas.frenteCanela, y, 'de'),
    );
  }
  return frente;
}

/** Distância mínima entre o centro de uma barra e a superfície do corpo, sem atravessar a pele. */
export const RENTE = 0.0145 + 0.011;

// ---------- Barra ----------

/**
 * Onde cada mão segura a barra. Uma pessoa nunca mantém a barra perfeitamente nivelada:
 * um lado sobe um pouco antes do outro, ela desvia alguns milímetros e treme no esforço.
 * @param {THREE.Vector3} centro centro da barra no movimento ideal
 * @param {number} pegada distância de cada mão até o centro
 * @param {number} [livre] 0 com a barra apoiada (no chão, no suporte), 1 solta nas mãos
 * @returns {{1: THREE.Vector3, [-1]: THREE.Vector3, centro: THREE.Vector3, eixo: THREE.Vector3}}
 */
export function maosNaBarra(rig, centro, pegada, livre = 1) {
  const forca = tensao(rig);
  const rolar = livre * (0.006 * oscila(rig, 0.11, 11) + 0.0035 * forca * oscila(rig, 3.1, 12));
  const guinar = livre * 0.004 * oscila(rig, 0.09, 13);
  const c = centro.clone();
  c.y += livre * 0.0011 * forca * oscila(rig, 6.5, 14);
  c.x += livre * 0.003 * oscila(rig, 0.08, 15);
  const eixo = v(Math.cos(rolar) * Math.cos(guinar), Math.sin(rolar), Math.sin(guinar)).normalize();
  return { 1: c.clone().addScaledVector(eixo, pegada), [-1]: c.clone().addScaledVector(eixo, -pegada), centro: c, eixo };
}

/** Coloca a barra na posição e na inclinação dadas por maosNaBarra. */
export function assentarBarra(barra, maos) {
  barra.position.copy(maos.centro);
  barra.quaternion.setFromUnitVectors(X, maos.eixo);
}

/** Coloca a barra passando pelos pontos em que a mão esquerda e a direita seguram. */
export function barraEntreMaos(barra, esquerda, direita) {
  barra.position.copy(esquerda).add(direita).multiplyScalar(0.5);
  barra.quaternion.setFromUnitVectors(X, esquerda.clone().sub(direita).normalize());
}

/** Ângulos de câmera para exercícios em pé. `altura` é o ponto mais alto do movimento. */
export function vistasEmPe(altura = 1.85) {
  const k = altura / 1.85;
  return {
    alvo: [0, altura * 0.49, 0.05],
    vistas: [
      { id: 'perspectiva', nome: 'Perspectiva', posicao: [2.9 * k, 1.9 * k, 4.0 * k] },
      { id: 'lado', nome: 'Lado', posicao: [5.1 * k, 1.2 * k, 1.0 * k] },
      { id: 'frente', nome: 'Frente', posicao: [0, 1.3 * k, 5.3 * k] },
      { id: 'costas', nome: 'Costas', posicao: [0.6 * k, 1.5 * k, -5.2 * k] },
    ],
  };
}

// ---------- Deitado no banco ----------

const ALTURA_BANCO = 0.43;

/**
 * Cria o banco e calcula como o avatar deita nele: cabeça para -Z, pés para +Z,
 * linha dos ombros em z = 0, com costas e glúteos encostados no estofado.
 */
export function montarBanco(rig) {
  const m = rig.medidas;
  // Cada corpo tem costas e glúteos em profundidades diferentes; esta inclinação encosta os dois.
  const ajuste = clamp(Math.atan2(m.costas - m.gluteos, m.alturaCostas - m.alturaGluteos), -0.14, 0.14);
  const giro = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2 + ajuste);
  const deitado = (ponto) => ponto.clone().applyQuaternion(giro);
  const raiz = v(0, ALTURA_BANCO - deitado(v(0, m.alturaCostas, -m.costas)).y, -deitado(rig._pos('LeftArm')).z);
  /** Leva um ponto do avatar em pé para onde ele fica com o avatar deitado. */
  const paraMundo = (ponto) => deitado(ponto).add(raiz);
  const zQuadril = paraMundo(rig._pos('Hips')).z;
  const banco = criarBanco({ altura: ALTURA_BANCO, comprimento: 1.22 });
  banco.position.z = zQuadril + 0.16 - 0.61; // o banco termina logo depois dos glúteos
  return { banco, raiz, giro, zQuadril, paraMundo };
}

const ABERTURA_COXAS = 0.42; // coxas abertas para os lados (radianos)
const RECUO_DOS_PES = 0.22; // canela inclinada: o pé fica um pouco atrás do joelho (radianos)

/**
 * Deita o avatar no banco, com leve arco torácico e os pés firmes no chão:
 * coxas quase na horizontal, joelhos dobrados perto de 90° e pés apoiados inteiros.
 */
export function deitarNoBanco(rig, base, arco = 0) {
  rig.raiz(base.raiz, base.giro);
  rig.girar('Spine1', X, -0.03);
  rig.girar('Spine2', X, -0.03 - arco);
  respirar(rig);
  // A cabeça apoia no estofado: se a parte de trás dela ficaria afundada (cada modelo tem
  // a cabeça em uma posição em relação às costas), o queixo desce o necessário.
  const m = rig.medidas;
  const cabeca = rig._pos('Head');
  const nuca = rig.pontoDoOsso('Head', v(0, m.alturaNuca - cabeca.y, -m.nuca - cabeca.z));
  const afunda = ALTURA_BANCO - 0.012 - nuca.y;
  const alavanca = Math.max(0.08, m.alturaNuca - rig._pos('Neck').y);
  rig.girar('Neck', X, 0.06 + clamp(afunda / alavanca, 0, 0.45) + 0.008 * oscila(rig, 0.15, 6));
  for (const lado of [1, -1]) {
    // O joelho fica na altura que a canela permite com o pé no chão; a coxa vai do quadril até ele.
    const { l1, l2 } = rig.comprimentos('perna', lado);
    const quadril = rig.posicaoMundo(osso(lado, 'UpLeg'));
    const alturaJoelho = rig.alturaTornozelo + l2 * Math.cos(RECUO_DOS_PES);
    const queda = clamp((quadril.y - alturaJoelho) / l1, -0.6, 0.9);
    const alcance = l1 * Math.sqrt(1 - queda * queda);
    const joelho = v(
      quadril.x + lado * alcance * Math.sin(ABERTURA_COXAS),
      quadril.y - l1 * queda,
      quadril.z + alcance * Math.cos(ABERTURA_COXAS),
    );
    const tornozelo = v(joelho.x + lado * 0.03, rig.alturaTornozelo, joelho.z - l2 * Math.sin(RECUO_DOS_PES));
    rig.ikPerna(lado, tornozelo, joelho.clone().sub(quadril), lado * 0.35);
  }
}

/** Ângulos de câmera para exercícios deitados no banco. */
export const vistasNoBanco = {
  alvo: [0, 0.5, 0.22],
  vistas: [
    { id: 'perspectiva', nome: 'Perspectiva', posicao: [2.55, 1.85, 3.05] },
    { id: 'lado', nome: 'Lado', posicao: [4.0, 0.92, 0.85] },
    { id: 'pes', nome: 'Pés', posicao: [0, 1.25, 4.9] },
    { id: 'cima', nome: 'Cima', posicao: [0, 5.2, 0.3], alvo: [0, 0.4, 0.25] },
  ],
};
