// Levantamento terra convencional. A barra sai do chão e sobe rente às pernas até o quadril estender.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, clamp, osso, pesNoChao, posicionarTronco, vistasEmPe, zDosPes, maosNaBarra, assentarBarra } from './comum.js';

const RAIO_ANILHA = 0.225; // com a anilha no chão, o eixo da barra fica nessa altura
const PEGADA = 0.25; // mãos por fora dos joelhos
const INCLINACAO_BAIXO = 1.38; // tronco bem inclinado na saída
const Z_QUADRIL_BAIXO = -0.25;

// Braços pendurados: dedos para baixo, palma voltada para o corpo.
const mao = { dedos: v(0, -1, 0), palma: v(0, 0, -1) };

const ciclo = criarCiclo(
  { ida: 1.5, pausaFim: 0.5, volta: 1.5, pausaInicio: 0.5 },
  { ida: 'Subida', pausaFim: 'Em pé', volta: 'Descida', pausaInicio: 'Barra no chão' },
  { esforco: 'ida', travada: 0.4 },
);

/** Posiciona tronco e pernas para o ponto p da subida (0 = barra no chão, 1 = em pé). */
function postura(rig, p, yQuadrilBaixo) {
  // As pernas estendem primeiro; o tronco levanta mais no fim.
  const q = clamp(p, 0, 1); // o progresso passa um nada de 0 e de 1 quando o corpo assenta
  const pernas = 1 - Math.pow(1 - q, 1.5);
  const tronco = Math.pow(q, 1.4);
  posicionarTronco(rig, {
    quadril: v(0, lerp(yQuadrilBaixo, rig._pos('Hips').y - 0.02, pernas), lerp(Z_QUADRIL_BAIXO, 0.04, p)),
    inclinacao: lerp(INCLINACAO_BAIXO, 0.0, tronco),
    extensao: 0.03,
    olhar: 0.35,
  });
  pesNoChao(rig, { afastamento: 0.13, abertura: 0.15 });
}

/** Onde a barra fica com os braços estendidos a partir da posição atual dos ombros. */
function pontoDaBarra(rig, lado, p) {
  const ombro = rig.posicaoMundo(osso(lado, 'Arm'));
  const alcance = rig.alcance('braco', lado) * 0.985;
  const zPulso = zDosPes(rig) + lerp(0.1, 0.145, p) - MAO.palma * mao.palma.z; // a barra sobe rente às pernas
  const dx = PEGADA - Math.abs(ombro.x);
  const dz = zPulso - ombro.z;
  const yPulso = ombro.y - Math.sqrt(Math.max(0, alcance * alcance - dx * dx - dz * dz));
  return v(lado * PEGADA, yPulso, zPulso)
    .addScaledVector(mao.dedos, MAO.dedos)
    .addScaledVector(mao.palma, MAO.palma);
}

export default {
  id: 'levantamento-terra',
  nome: 'Levantamento terra',
  grupo: 'Costas e pernas',
  musculos: {
    primarios: ['Glúteo máximo', 'Posteriores da coxa', 'Eretores da espinha'],
    secundarios: ['Quadríceps', 'Trapézio', 'Antebraços'],
  },
  passos: [
    'Fique com a barra sobre o meio dos pés, pés na largura do quadril.',
    'Dobre o quadril e os joelhos e segure a barra por fora das pernas.',
    'Peito aberto, coluna reta e ombros um pouco à frente da barra.',
    'Empurre o chão com as pernas e suba a barra rente às canelas e às coxas.',
    'Termine de pé, com quadril e joelhos estendidos. Desça pelo mesmo caminho.',
  ],
  atencao: [
    'A coluna fica reta do início ao fim. Nunca arredonde a lombar.',
    'A barra sobe encostada no corpo. Se ela se afasta, a lombar sofre.',
    'No alto, não incline o tronco para trás: basta ficar ereto.',
  ],
  ciclo,
  ...vistasEmPe(1.7),

  montar(rig) {
    const grupo = new THREE.Group();
    const barra = criarBarra({ anilhas: [RAIO_ANILHA] });
    grupo.add(barra);

    // Acha a altura do quadril em que, na saída, a barra encosta as anilhas no chão.
    const tentativa = 0.66;
    rig.reiniciar();
    postura(rig, 0, tentativa);
    const yQuadrilBaixo = tentativa - (pontoDaBarra(rig, 1, 0).y - RAIO_ANILHA);
    rig.reiniciar();

    return { grupo, barra, yQuadrilBaixo };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);
    postura(rig, p, cena.yQuadrilBaixo);
    const centro = pontoDaBarra(rig, 1, p).add(pontoDaBarra(rig, -1, p)).multiplyScalar(0.5);
    // no chão a barra está apoiada e nivelada; solta, passa a oscilar nas mãos
    const maos = maosNaBarra(rig, centro, PEGADA, clamp(p * 6, 0, 1));
    assentarBarra(cena.barra, maos);
    for (const lado of [1, -1]) rig.segurar(lado, maos[lado], v(lado * 0.3, 0.2, -1), mao);
  },
};
