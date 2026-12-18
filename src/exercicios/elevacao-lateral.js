// Elevação lateral com halteres. Os braços sobem pelos lados até a altura dos ombros.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarHalter } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import { v, lerp, osso, pesNoChao, posicionarTronco, ritmoDoOmbro, vistasEmPe } from './comum.js';
import { oscila } from '../vida.js';

const PLANO = 0.3; // os braços sobem um pouco à frente da linha do corpo (plano da escápula)
const EIXO_X = v(1, 0, 0);

const ciclo = criarCiclo(
  { ida: 1.2, pausaFim: 0.3, volta: 1.6, pausaInicio: 0.4 },
  { ida: 'Subida', pausaFim: 'Altura dos ombros', volta: 'Descida', pausaInicio: 'Braços ao lado' },
  { esforco: 'ida', travada: 0.2 },
);

export default {
  id: 'elevacao-lateral',
  nome: 'Elevação lateral com halteres',
  grupo: 'Ombros',
  musculos: {
    primarios: ['Deltoide médio'],
    secundarios: ['Deltoide anterior', 'Trapézio superior', 'Supraespinhal'],
  },
  passos: [
    'Fique de pé com um halter em cada mão, palmas voltadas para o corpo.',
    'Solte levemente os cotovelos e incline o tronco um pouquinho à frente.',
    'Eleve os braços pelos lados até a altura dos ombros.',
    'No alto, as palmas ficam para baixo e os cotovelos na linha dos punhos.',
    'Desça devagar, sem deixar os halteres encostarem no corpo.',
  ],
  atencao: [
    'Não suba além da linha dos ombros.',
    'Sem balanço: se precisar de impulso, o halter está pesado demais.',
    'Não encolha os ombros em direção às orelhas.',
  ],
  ciclo,
  ...vistasEmPe(1.85),

  montar() {
    const grupo = new THREE.Group();
    const halteres = { 1: criarHalter(), [-1]: criarHalter() };
    grupo.add(halteres[1], halteres[-1]);
    return { grupo, halteres };
  },

  posar(rig, t, cena) {
    const p = ciclo.progresso(t, rig.vida);

    posicionarTronco(rig, { quadril: v(0, rig._pos('Hips').y - 0.015, 0.0), inclinacao: 0.07 });
    pesNoChao(rig, { afastamento: 0.14, abertura: 0.18 });

    for (const lado of [1, -1]) {
      // ângulo do braço a partir da vertical; os dois lados nunca sobem exatamente juntos
      const abertura = lerp(0.2, 1.5, p) + lado * 0.03 * oscila(rig, 0.1, 23);
      rig.elevarOmbro(lado, ritmoDoOmbro(abertura)); // o ombro acompanha o braço
      const ombro = rig.posicaoMundo(osso(lado, 'Arm'));
      const paraFora = v(lado * Math.cos(PLANO), 0, Math.sin(PLANO));
      const paraBaixo = v(0, -1, 0);
      // O braço gira no plano formado por "para fora" e "para baixo".
      const braco = paraFora.clone().multiplyScalar(Math.sin(abertura)).addScaledVector(paraBaixo, Math.cos(abertura));
      const mao = {
        dedos: braco,
        palma: paraFora.clone().multiplyScalar(-Math.cos(abertura)).addScaledVector(paraBaixo, Math.sin(abertura)),
      };
      const alcance = rig.alcance('braco', lado) * 0.955; // cotovelo levemente solto
      const ponto = ombro
        .clone()
        .addScaledVector(braco, alcance + MAO.dedos)
        .addScaledVector(mao.palma, MAO.palma);
      rig.segurar(lado, ponto, v(0, 0.35, -1), mao);

      // O pegador do halter fica atravessado na palma.
      const pegador = new THREE.Vector3().crossVectors(mao.dedos, mao.palma).normalize();
      cena.halteres[lado].position.copy(ponto);
      cena.halteres[lado].quaternion.setFromUnitVectors(EIXO_X, pegador);
    }
  },
};
