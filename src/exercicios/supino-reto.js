// Supino reto com barra.
// O avatar fica deitado com a cabeça para -Z e os pés para +Z; a barra corre ao longo de X.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra, criarSuporte } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, osso, montarBanco, deitarNoBanco, vistasNoBanco, maosNaBarra, assentarBarra } from './comum.js';

const RAIO_BARRA = 0.0145;
const PEGADA = 0.33; // distância de cada mão até o centro da barra
const Z_PEITO = 0.1; // a barra desce em direção à parte baixa do peito

// Mão no supino: dedos para cima, levemente inclinados para trás; palma voltada para os pés.
const INCLINACAO = 0.35;
const mao = {
  dedos: v(0, Math.cos(INCLINACAO), -Math.sin(INCLINACAO)),
  palma: v(0, Math.sin(INCLINACAO), Math.cos(INCLINACAO)),
};
const PULSO_ABAIXO_DA_BARRA = mao.dedos.y * MAO.dedos + mao.palma.y * MAO.palma;

const ciclo = criarCiclo(
  { ida: 1.5, pausaFim: 0.25, volta: 1.1, pausaInicio: 0.65 },
  { ida: 'Descida', pausaFim: 'Pausa no peito', volta: 'Subida', pausaInicio: 'Braços estendidos' },
  { esforco: 'volta', travada: 0.35 },
);

export default {
  id: 'supino-reto',
  nome: 'Supino reto com barra',
  grupo: 'Peito',
  musculos: {
    primarios: ['Peitoral maior'],
    secundarios: ['Tríceps', 'Deltoide anterior'],
  },
  passos: [
    'Deite com os olhos embaixo da barra e os pés firmes no chão.',
    'Segure a barra um pouco além da largura dos ombros e junte as escápulas.',
    'Tire a barra do suporte e leve até a linha dos ombros, braços estendidos.',
    'Desça controlando até tocar a parte baixa do peito, com os antebraços na vertical.',
    'Empurre a barra para cima e levemente para trás, até estender os braços.',
  ],
  atencao: [
    'Mantenha os cotovelos a cerca de 45° a 70° do tronco, sem abrir até a linha dos ombros.',
    'Não tire os glúteos do banco nem quique a barra no peito.',
    'Com carga alta, treine com alguém para acompanhar a barra.',
  ],
  ciclo,
  ...vistasNoBanco,

  montar(rig) {
    const grupo = new THREE.Group();
    const base = montarBanco(rig);
    const barra = criarBarra({ anilhas: [0.17, 0.13] });
    const suporte = criarSuporte({ alturaGancho: 0.98 });
    suporte.position.z = -0.27;
    grupo.add(base.banco, barra, suporte);
    return { grupo, barra, base };
  },

  posar(rig, t, cena) {
    const s = ciclo.progresso(t, rig.vida);

    deitarNoBanco(rig, cena.base, 0.03 * s);
    for (const lado of [1, -1]) {
      // escápulas juntas: os ombros recuam em direção ao banco na descida
      rig.girar(osso(lado, 'Shoulder'), v(0, 1, 0), lado * (0.06 + 0.1 * s));
    }

    // Trajetória da barra: do alto, sobre os ombros, até a parte baixa do peito.
    const ombro = rig.posicaoMundo('LeftArm');
    const alcance = rig.alcance('braco', 1) * 0.975;
    const lateral = PEGADA - Math.abs(ombro.x);
    const yTopo = ombro.y + Math.sqrt(alcance * alcance - lateral * lateral) + PULSO_ABAIXO_DA_BARRA;
    const esterno = v(0, rig._pos('LeftArm').y - Z_PEITO, rig.medidas.peito);
    const yPeito = cena.base.paraMundo(esterno).y + RAIO_BARRA;
    const centro = v(0, lerp(yTopo, yPeito, s), lerp(0, Z_PEITO, Math.pow(Math.max(s, 0), 0.8)));
    const maos = maosNaBarra(rig, centro, PEGADA);
    assentarBarra(cena.barra, maos);
    for (const lado of [1, -1]) rig.segurar(lado, maos[lado], v(lado * 0.55, -1, 0.4), mao);
  },
};
