// Tríceps testa com barra, deitado no banco. Só os cotovelos dobram; a barra desce até perto da testa.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, osso, montarBanco, deitarNoBanco, vistasNoBanco, barraEntreMaos } from './comum.js';
import { oscila } from '../vida.js';

const BRACO = 0.1; // braços um pouco inclinados em direção à cabeça (radianos)

const ciclo = criarCiclo(
  { ida: 1.5, pausaFim: 0.25, volta: 1.2, pausaInicio: 0.5 },
  { ida: 'Descida', pausaFim: 'Cotovelos dobrados', volta: 'Subida', pausaInicio: 'Braços estendidos' },
  { esforco: 'volta', travada: 0.2 },
);

export default {
  id: 'triceps-testa',
  nome: 'Tríceps testa com barra',
  grupo: 'Braços',
  musculos: {
    primarios: ['Tríceps braquial'],
    secundarios: ['Ancôneo', 'Antebraços'],
  },
  passos: [
    'Deite no banco com os pés firmes no chão.',
    'Segure a barra na largura dos ombros e estenda os braços acima do peito.',
    'Incline os braços um pouco em direção à cabeça e mantenha essa posição.',
    'Dobre só os cotovelos e desça a barra até a altura da testa.',
    'Estenda os cotovelos e volte ao início, sem mover os braços.',
  ],
  atencao: [
    'Os cotovelos apontam para cima e não abrem para os lados.',
    'Só o antebraço se move: o braço fica parado do ombro ao cotovelo.',
    'Desça devagar. A barra passa perto do rosto.',
  ],
  ciclo,
  ...vistasNoBanco,

  montar(rig) {
    const grupo = new THREE.Group();
    const base = montarBanco(rig);
    const barra = criarBarra({ anilhas: [0.13] });
    grupo.add(base.banco, barra);
    return { grupo, barra, base };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);
    deitarNoBanco(rig, cena.base);

    // O antebraço gira em torno do cotovelo; a mão segue o antebraço.
    const pontos = {};
    for (const lado of [1, -1]) {
      // um braço costuma adiantar um pouco em relação ao outro
      const angulo = BRACO + lerp(0.14, 1.72, p) + lado * 0.018 * oscila(rig, 0.1, 22);
      const mao = {
        dedos: v(0, Math.cos(angulo), -Math.sin(angulo)),
        palma: v(0, Math.sin(angulo), Math.cos(angulo)),
      };
      const { l1, l2 } = rig.comprimentos('braco', lado);
      const ombro = rig.posicaoMundo(osso(lado, 'Arm'));
      const braco = v(lado * 0.06, Math.cos(BRACO), -Math.sin(BRACO)).normalize();
      const cotovelo = ombro.clone().addScaledVector(braco, l1);
      const ponto = cotovelo
        .clone()
        .addScaledVector(mao.dedos, l2 + MAO.dedos)
        .addScaledVector(mao.palma, MAO.palma);
      rig.segurar(lado, ponto, braco, mao);
      pontos[lado] = ponto;
    }
    barraEntreMaos(cena.barra, pontos[1], pontos[-1]);
  },
};
