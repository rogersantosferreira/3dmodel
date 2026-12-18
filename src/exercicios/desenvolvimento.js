// Desenvolvimento com barra em pé. A barra sai da altura das clavículas e vai acima da cabeça.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, degrau, pesNoChao, posicionarTronco, ritmoDoOmbro, vistasEmPe, maosNaBarra, assentarBarra } from './comum.js';

const PEGADA = 0.27; // distância de cada mão até o centro da barra

// Dedos para cima, levemente inclinados para trás; palma para a frente.
const INCLINACAO = 0.35;
const mao = {
  dedos: v(0, Math.cos(INCLINACAO), -Math.sin(INCLINACAO)),
  palma: v(0, Math.sin(INCLINACAO), Math.cos(INCLINACAO)),
};
const PULSO_ABAIXO_DA_BARRA = mao.dedos.y * MAO.dedos + mao.palma.y * MAO.palma;

const ciclo = criarCiclo(
  { ida: 1.2, pausaFim: 0.35, volta: 1.5, pausaInicio: 0.45 },
  { ida: 'Subida', pausaFim: 'Braços estendidos', volta: 'Descida', pausaInicio: 'Barra no peito' },
  { esforco: 'ida', travada: 0.35 },
);

export default {
  id: 'desenvolvimento',
  nome: 'Desenvolvimento com barra',
  grupo: 'Ombros',
  musculos: {
    primarios: ['Deltoide anterior', 'Deltoide médio'],
    secundarios: ['Tríceps', 'Trapézio superior', 'Abdômen'],
  },
  passos: [
    'Fique de pé, pés na largura do quadril, abdômen e glúteos contraídos.',
    'Segure a barra um pouco além dos ombros, apoiada na altura das clavículas.',
    'Empurre a barra para cima, passando rente ao rosto.',
    'Termine com os braços estendidos e a barra sobre a linha dos ombros.',
    'Desça controlando até as clavículas.',
  ],
  atencao: [
    'Não arqueie a lombar para trás. Se acontecer, reduza a carga.',
    'Os antebraços ficam na vertical, com os cotovelos embaixo da barra.',
    'Não use impulso das pernas: os joelhos ficam parados.',
  ],
  ciclo,
  ...vistasEmPe(2.2),

  montar() {
    const grupo = new THREE.Group();
    const barra = criarBarra({ anilhas: [0.17] });
    grupo.add(barra);
    return { grupo, barra };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);

    posicionarTronco(rig, {
      quadril: v(0, rig._pos('Hips').y - 0.012, 0.03),
      inclinacao: 0.02,
      extensao: 0.03 * (1 - p),
    });
    pesNoChao(rig, { afastamento: 0.16, abertura: 0.2 });

    // Os ombros sobem junto com os braços: quase nada com a barra no peito, bastante no alto.
    for (const lado of [1, -1]) rig.elevarOmbro(lado, ritmoDoOmbro(lerp(0.75, 3.0, p)));

    const ombro = rig.posicaoMundo('LeftArm');
    const alcance = rig.alcance('braco', 1) * 0.975;
    const lateral = PEGADA - Math.abs(ombro.x);
    const zTopo = ombro.z + 0.03;
    const yTopo = ombro.y + Math.sqrt(alcance * alcance - lateral * lateral - 0.03 * 0.03) + PULSO_ABAIXO_DA_BARRA;
    // sobe reto na frente do rosto e só então recua para cima dos ombros
    const zRosto = rig.medidas.rosto + 0.04 + rig.posicaoMundo('Hips').z - rig._pos('Hips').z;
    const barra = v(0, lerp(ombro.y + 0.04, yTopo, p), lerp(zRosto, zTopo, degrau(p, 0.4, 0.95)));
    const maos = maosNaBarra(rig, barra, PEGADA);
    assentarBarra(cena.barra, maos);
    for (const lado of [1, -1]) rig.segurar(lado, maos[lado], v(lado * 0.5, -1, 0.45), mao);
  },
};
