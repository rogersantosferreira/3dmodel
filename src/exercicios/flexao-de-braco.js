// Flexão de braço. Corpo em prancha, girando em torno da ponta dos pés.
// Os pés ficam perto de z = 0 e a cabeça aponta para +Z.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarColchonete } from '../equipamentos.js';
import { v, lerp, X, osso } from './comum.js';

const ABERTURA_MAOS = 0.085; // cada mão fica este tanto para fora do ombro
const ALTURA_PULSO = 0.03; // pulso com a palma apoiada no chão

// Palma no chão, dedos apontando para a frente.
const mao = { dedos: v(0, 0, 1), palma: v(0, -1, 0) };

const ciclo = criarCiclo(
  { ida: 1.4, pausaFim: 0.25, volta: 1.1, pausaInicio: 0.5 },
  { ida: 'Descida', pausaFim: 'Peito perto do chão', volta: 'Subida', pausaInicio: 'Braços estendidos' },
  { esforco: 'volta', travada: 0.25 },
);

export default {
  id: 'flexao-de-braco',
  nome: 'Flexão de braço',
  grupo: 'Peito',
  musculos: {
    primarios: ['Peitoral maior'],
    secundarios: ['Tríceps', 'Deltoide anterior', 'Abdômen'],
  },
  passos: [
    'Apoie as mãos no chão, um pouco além da largura dos ombros.',
    'Estenda as pernas e apoie a ponta dos pés, com o corpo em linha reta.',
    'Contraia abdômen e glúteos para o quadril não cair.',
    'Dobre os cotovelos e desça até o peito ficar perto do chão.',
    'Empurre o chão e volte até estender os braços.',
  ],
  atencao: [
    'O corpo desce e sobe como uma tábua: quadril nem caído nem empinado.',
    'Cotovelos a cerca de 45° do tronco, sem abrir para os lados.',
    'Se for difícil, comece com os joelhos apoiados.',
  ],
  ciclo,
  alvo: [0, 0.3, 0.75],
  vistas: [
    { id: 'perspectiva', nome: 'Perspectiva', posicao: [2.9, 1.5, 3.4] },
    { id: 'lado', nome: 'Lado', posicao: [4.6, 0.7, 0.9] },
    { id: 'frente', nome: 'Frente', posicao: [0.5, 0.9, 5.2] },
    { id: 'cima', nome: 'Cima', posicao: [0, 5.4, 0.8], alvo: [0, 0.2, 0.75] },
  ],

  montar() {
    const grupo = new THREE.Group();
    const colchonete = criarColchonete({ comprimento: 2.1 });
    colchonete.position.z = 0.78;
    grupo.add(colchonete);
    return { grupo };
  },

  posar(rig, t) {
    const p = ciclo.progresso(t, rig.vida);

    // Inclinação da prancha que deixa os ombros na altura desejada.
    const apoio = rig._pos('LeftToeBase');
    const ombro = rig._pos('LeftArm');
    const a = ombro.y - apoio.y; // ao longo do corpo
    const b = apoio.z - ombro.z; // para as costas
    // embaixo, o peito fica a poucos centímetros do chão
    const ombroBaixo = rig.medidas.peito - ombro.z + 0.05;
    // em cima, os braços ficam quase estendidos, seja qual for o comprimento deles
    const alcance = rig.alcance('braco', 1) * 0.97;
    const ombroAlto = ALTURA_PULSO + Math.sqrt(alcance * alcance - ABERTURA_MAOS * ABERTURA_MAOS - 0.03 * 0.03);
    const altura = lerp(ombroAlto, ombroBaixo, p) - apoio.y;
    const inclinacao = Math.asin(altura / Math.hypot(a, b)) - Math.atan2(b, a);

    // Gira o corpo de bruços e encaixa a ponta dos pés no chão.
    const giro = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2 - inclinacao);
    const raiz = v(0, apoio.y, 0).sub(v(0, apoio.y, apoio.z).applyQuaternion(giro));
    rig.raiz(raiz, giro);

    rig.girar('Neck', X, -0.2); // olhar um pouco à frente das mãos
    rig.girar('Head', X, -0.15);
    for (const lado of [1, -1]) {
      rig.girar(osso(lado, 'ToeBase'), X, -(Math.PI / 2 - inclinacao) * 0.95); // dedos dos pés dobrados no chão
      const pulso = v(lado * (ombro.x + ABERTURA_MAOS), ALTURA_PULSO, a * 0.95); // mãos um pouco atrás da linha dos ombros
      rig.ikBraco(lado, pulso, v(lado * 0.75, 0.25, -1), mao);
      rig.espalmar(lado);
    }
  },
};
