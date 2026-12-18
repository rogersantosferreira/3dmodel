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

// ---------- De pé ----------

/** Apoia os dois pés planos no chão, com os joelhos apontando para as pontas dos pés. */
export function pesNoChao(rig, { afastamento = 0.15, abertura = 0.2, z = -0.02 } = {}) {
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
 *   inclinacao: radianos à frente; extensao: abre o peito; olhar: quanto a cabeça compensa a inclinação
 */
export function posicionarTronco(rig, { quadril, inclinacao, extensao = 0, olhar = 0.3 }) {
  rig.moverQuadril(quadril);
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
const DEITADO = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);

/**
 * Cria o banco e calcula onde o avatar deita: cabeça para -Z, pés para +Z,
 * linha dos ombros em z = 0.
 */
export function montarBanco(rig) {
  const raiz = v(0, ALTURA_BANCO + rig.medidas.costas, rig._pos('LeftArm').y);
  const zQuadril = raiz.z - rig._pos('Hips').y;
  const banco = criarBanco({ altura: ALTURA_BANCO, comprimento: 1.22 });
  banco.position.z = zQuadril + 0.16 - 0.61; // o banco termina logo depois dos glúteos
  return { banco, raiz, zQuadril };
}

/** Deita o avatar no banco, com leve arco torácico e os pés firmes no chão. */
export function deitarNoBanco(rig, base, arco = 0) {
  rig.raiz(base.raiz, DEITADO);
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
