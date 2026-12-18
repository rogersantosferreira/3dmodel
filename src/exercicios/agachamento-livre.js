// Agachamento livre com barra alta.
// O avatar fica de pé olhando para +Z; a barra corre ao longo de X, apoiada nos trapézios.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { v, lerp, pesNoChao, posicionarTronco, vistasEmPe, barraEntreMaos } from './comum.js';

const PEGADA = 0.42; // distância de cada mão até o centro da barra

const ciclo = criarCiclo(
  { ida: 1.6, pausaFim: 0.2, volta: 1.3, pausaInicio: 0.6 },
  { ida: 'Descida', pausaFim: 'Fundo do agachamento', volta: 'Subida', pausaInicio: 'Em pé' },
  { esforco: 'volta', travada: 0.4 },
);

export default {
  id: 'agachamento-livre',
  nome: 'Agachamento livre com barra',
  grupo: 'Pernas',
  musculos: {
    primarios: ['Quadríceps', 'Glúteo máximo'],
    secundarios: ['Posteriores da coxa', 'Adutores', 'Eretores da espinha'],
  },
  passos: [
    'Apoie a barra na parte alta das costas, sobre os trapézios, e segure firme.',
    'Afaste os pés na largura dos ombros, com as pontas levemente para fora.',
    'Inspire, contraia o abdômen e desça levando o quadril para trás e para baixo.',
    'Desça até as coxas ficarem paralelas ao chão, com os joelhos na direção dos pés.',
    'Suba empurrando o chão, com tronco e quadril subindo juntos.',
  ],
  atencao: [
    'Mantenha a coluna neutra do início ao fim, sem arredondar a lombar no fundo.',
    'Os calcanhares ficam no chão durante todo o movimento.',
    'Não deixe os joelhos caírem para dentro na subida.',
  ],
  ciclo,
  ...vistasEmPe(1.85),

  montar() {
    const grupo = new THREE.Group();
    const barra = criarBarra({ anilhas: [0.17, 0.13] });
    grupo.add(barra);
    return { grupo, barra };
  },

  posar(rig, t, cena) {
    const s = ciclo.progresso(t, rig.vida);

    // Quadril desce e vai para trás; o tronco inclina para manter a barra sobre o meio do pé.
    posicionarTronco(rig, {
      quadril: v(0, lerp(rig._pos('Hips').y - 0.025, 0.52, s), lerp(0.06, -0.16, s)),
      inclinacao: lerp(0.08, 0.8, s),
      extensao: 0.05 * s,
      olhar: 0.12, // pescoço neutro: a cabeça acompanha o tronco, sem jogar a nuca contra a barra
    });
    pesNoChao(rig, { afastamento: 0.21, abertura: 0.35 });

    const tronco = rig.rotacaoDoOsso('Spine2');
    const barra = rig.pontoDoOsso('Spine2', v(...rig.medidas.trapezio)); // apoiada nos trapézios
    // a barra acompanha os ombros, inclusive quando eles saem um pouco do nível
    const eixo = v(1, 0, 0).applyQuaternion(tronco);
    const maos = { 1: barra.clone().addScaledVector(eixo, PEGADA), [-1]: barra.clone().addScaledVector(eixo, -PEGADA) };
    barraEntreMaos(cena.barra, maos[1], maos[-1]);

    // Mão na barra: dedos para cima, palma para a frente (no referencial do tronco).
    const mao = {
      dedos: v(0, 1, 0).applyQuaternion(tronco),
      palma: v(0, 0, 1).applyQuaternion(tronco),
    };
    for (const lado of [1, -1]) {
      const cotovelo = v(lado * 0.2, -1, -0.45).applyQuaternion(tronco);
      rig.segurar(lado, maos[lado], cotovelo, mao);
    }
  },
};
