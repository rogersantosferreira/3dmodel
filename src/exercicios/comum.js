// Peças reaproveitadas pelos exercícios: posturas de base e ângulos de câmera.

import * as THREE from 'three';
import { criarBanco } from '../equipamentos.js';

export const v = (x, y, z) => new THREE.Vector3(x, y, z);
export const X = v(1, 0, 0);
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
  rig.moverQuadril(v(quadril.x, quadril.y, quadril.z + zDosPes(rig)));
  rig.girar('Hips', X, inclinacao);
  rig.girar('Spine', X, -extensao);
  rig.girar('Spine1', X, -extensao);
  rig.girar('Neck', X, -olhar * inclinacao);
  rig.girar('Head', X, -olhar * 0.8 * inclinacao);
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

/** Deita o avatar no banco, com leve arco torácico e os pés firmes no chão. */
export function deitarNoBanco(rig, base, arco = 0) {
  rig.raiz(base.raiz, base.giro);
  rig.girar('Spine1', X, -0.05);
  rig.girar('Spine2', X, -0.05 - arco);
  rig.girar('Neck', X, 0.06);
  for (const lado of [1, -1]) {
    rig.ikPerna(lado, v(lado * 0.3, rig.alturaTornozelo, base.zQuadril + 0.64), v(lado * 0.35, 1, 0.5), lado * 0.3);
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
