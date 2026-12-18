// Remada curvada com barra. Tronco inclinado e parado; a barra sobe até o abdômen.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, osso, pesNoChao, posicionarTronco, vistasEmPe, maosNaBarra, assentarBarra, frenteDasPernas, RENTE } from './comum.js';

const PEGADA = 0.29; // distância de cada mão até o centro da barra

// Dedos para baixo, palma voltada para as pernas.
const mao = { dedos: v(0, -1, 0), palma: v(0, 0, -1) };

const ciclo = criarCiclo(
  { ida: 1.1, pausaFim: 0.35, volta: 1.5, pausaInicio: 0.4 },
  { ida: 'Puxada', pausaFim: 'Contração', volta: 'Descida', pausaInicio: 'Braços estendidos' },
  { esforco: 'ida', travada: 0.2 },
);

export default {
  id: 'remada-curvada',
  nome: 'Remada curvada com barra',
  grupo: 'Costas',
  musculos: {
    primarios: ['Grande dorsal', 'Romboides', 'Trapézio médio'],
    secundarios: ['Bíceps', 'Deltoide posterior', 'Eretores da espinha'],
  },
  passos: [
    'Segure a barra com as palmas para baixo, um pouco além da largura dos ombros.',
    'Solte os joelhos e incline o tronco à frente, com a coluna reta.',
    'Deixe os braços estendidos, com a barra abaixo dos ombros.',
    'Puxe a barra até o abdômen, levando os cotovelos para trás.',
    'Aperte as escápulas no alto e desça controlando.',
  ],
  atencao: [
    'O tronco fica parado. Não suba o peito para puxar a barra no impulso.',
    'Mantenha a lombar reta e o abdômen contraído o tempo todo.',
    'Puxe com os cotovelos, sem encolher os ombros.',
  ],
  ciclo,
  ...vistasEmPe(1.55),

  montar() {
    const grupo = new THREE.Group();
    const barra = criarBarra({ anilhas: [0.17, 0.13] });
    grupo.add(barra);
    return { grupo, barra };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);

    posicionarTronco(rig, {
      quadril: v(0, rig._pos('Hips').y - 0.12, -0.2),
      inclinacao: 1.15 - 0.04 * p,
      extensao: 0.02 + 0.03 * p, // peito abre no alto da puxada
      olhar: 0.35,
    });
    pesNoChao(rig, { afastamento: 0.16, abertura: 0.2 });
    for (const lado of [1, -1]) {
      // escápulas se juntam na puxada
      rig.girar(osso(lado, 'Shoulder'), v(0, 1, 0), lado * 0.22 * p);
    }

    // Embaixo a barra pende dos braços estendidos; em cima encosta no abdômen.
    const ombro = rig.posicaoMundo('LeftArm');
    const alcance = rig.alcance('braco', 1) * 0.97;
    const dx = PEGADA - Math.abs(ombro.x);
    const embaixo = v(0, ombro.y - Math.sqrt(alcance * alcance - dx * dx), ombro.z)
      .addScaledVector(mao.dedos, MAO.dedos)
      .addScaledVector(mao.palma, MAO.palma);
    const emCima = rig.pontoDoOsso('Spine1', v(...rig.medidas.abdomen));
    const barra = embaixo.lerp(emCima, p);
    // se a coxa ou o joelho estiverem no caminho, a barra passa pela frente deles
    barra.z = Math.max(barra.z, frenteDasPernas(rig, barra.y) + RENTE);
    const maos = maosNaBarra(rig, barra, PEGADA);
    assentarBarra(cena.barra, maos);
    for (const lado of [1, -1]) rig.segurar(lado, maos[lado], v(lado * 0.45, 1, -0.7), mao);
  },
};
