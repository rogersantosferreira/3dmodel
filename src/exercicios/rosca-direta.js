// Rosca direta com barra. De pé, palmas para a frente; só os cotovelos dobram.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, osso, pesNoChao, posicionarTronco, vistasEmPe, barraEntreMaos, frenteDasPernas, RENTE } from './comum.js';
import { oscila } from '../vida.js';

const ciclo = criarCiclo(
  { ida: 1.2, pausaFim: 0.3, volta: 1.6, pausaInicio: 0.4 },
  { ida: 'Subida', pausaFim: 'Contração', volta: 'Descida', pausaInicio: 'Braços estendidos' },
  { esforco: 'ida', travada: 0.25 },
);

export default {
  id: 'rosca-direta',
  nome: 'Rosca direta com barra',
  grupo: 'Braços',
  musculos: {
    primarios: ['Bíceps braquial'],
    secundarios: ['Braquial', 'Braquiorradial'],
  },
  passos: [
    'Fique de pé, pés na largura do quadril, joelhos levemente soltos.',
    'Segure a barra com as palmas para a frente, mãos na largura dos ombros.',
    'Com os cotovelos junto ao corpo, dobre os braços e leve a barra até perto dos ombros.',
    'Segure um instante no alto, apertando os bíceps.',
    'Desça devagar até quase estender os braços.',
  ],
  atencao: [
    'Os cotovelos ficam parados ao lado do tronco, sem ir para trás nem abrir.',
    'Não balance o tronco para ajudar a subir a barra. Se precisar, reduza a carga.',
    'Mantenha os punhos retos, alinhados com os antebraços.',
  ],
  ciclo,
  ...vistasEmPe(1.85),

  montar() {
    const grupo = new THREE.Group();
    const barra = criarBarra({ anilhas: [0.13] });
    grupo.add(barra);
    return { grupo, barra };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);

    posicionarTronco(rig, { quadril: v(0, rig._pos('Hips').y - 0.015, 0.02), inclinacao: 0.02 });
    pesNoChao(rig, { afastamento: 0.14, abertura: 0.18 });

    // O antebraço gira em torno do cotovelo, que fica quase parado ao lado do tronco.
    // `avanco` inclina o braço inteiro para a frente, a partir do ombro.
    const maos = (avanco) => {
      const pontos = {};
      for (const lado of [1, -1]) {
        // um braço costuma adiantar um pouco em relação ao outro
        const flexao = lerp(0.3, 2.3, p) + lado * 0.02 * oscila(rig, 0.1, 21);
        const mao = {
          dedos: v(0, -Math.cos(flexao), Math.sin(flexao)), // segue o antebraço
          palma: v(0, Math.sin(flexao), Math.cos(flexao)),
        };
        const { l1, l2 } = rig.comprimentos('braco', lado);
        const ombro = rig.posicaoMundo(osso(lado, 'Arm'));
        const braco = v(lado * 0.11, -1, lerp(0.16, 0.24, p) + avanco).normalize();
        const cotovelo = ombro.clone().addScaledVector(braco, l1);
        const ponto = cotovelo
          .clone()
          .addScaledVector(mao.dedos, l2 + MAO.dedos)
          .addScaledVector(mao.palma, MAO.palma);
        pontos[lado] = { ponto, braco, mao };
      }
      return pontos;
    };
    // A barra nunca entra nas coxas: se elas estiverem no caminho, os braços avançam um pouco
    // mais a partir dos ombros, sem esticar além do que alcançam.
    let avanco = 0;
    let pontos = maos(avanco);
    for (let i = 0; i < 3; i++) {
      const altura = (pontos[1].ponto.y + pontos[-1].ponto.y) / 2;
      const falta = frenteDasPernas(rig, altura) + RENTE - Math.min(pontos[1].ponto.z, pontos[-1].ponto.z);
      if (falta <= 0) break;
      avanco += falta / 0.55; // o braço tem perto de 55 cm do ombro até a barra
      pontos = maos(avanco);
    }
    // o cotovelo aponta para trás e um pouco para baixo, seja qual for a inclinação do braço
    for (const lado of [1, -1]) rig.segurar(lado, pontos[lado].ponto, v(lado * 0.1, -0.35, -1), pontos[lado].mao);
    barraEntreMaos(cena.barra, pontos[1].ponto, pontos[-1].ponto);
  },
};
