// Levantamento terra convencional. A barra sai do chão e sobe rente às pernas até o quadril estender.
//
// A postura é resolvida pela mecânica do movimento, no plano de lado:
//   - a barra sobe na vertical, sobre o meio do pé;
//   - os braços ficam estendidos, então a altura da barra define a altura dos ombros;
//   - a canela começa inclinada à frente e vai para a vertical antes de a barra chegar ao
//     joelho (as pernas estendem primeiro);
//   - com ombros e joelhos definidos, o quadril é o ponto que respeita o comprimento do
//     tronco e o da coxa. A inclinação do tronco sai daí, sem ser escolhida à mão.
// Se a perna de um modelo ainda estiver no caminho, a barra contorna a perna: nunca atravessa.

import * as THREE from 'three';
import { criarCiclo } from '../ciclo.js';
import { criarBarra } from '../equipamentos.js';
import { PEGADA as MAO } from '../rig.js';
import {
  v, lerp, clamp, degrau, pesNoChao, posicionarTronco, vistasEmPe, zDosPes,
  maosNaBarra, assentarBarra, frenteDoSegmento, RENTE,
} from './comum.js';

const RAIO_ANILHA = 0.225; // com a anilha no chão, o eixo da barra fica nessa altura
const PEGADA = 0.25; // mãos por fora dos joelhos
const PES = 0.13; // distância de cada pé até a linha central
const CANELA_NA_SAIDA = 0.24; // inclinação da canela à frente com a barra no chão (radianos)
const MEIO_DO_PE = 0.085; // a barra fica esta distância à frente da linha dos pés
const CANELA_NO_JOELHO = 0; // canela na vertical quando a barra passa pelo joelho
const CANELA_EM_PE = 0.06; // em pé, o joelho fica quase estendido, sem travar (radianos)
const COXA_EM_PE = 0.13; // e o quadril um pouco atrás dos joelhos, com as coxas atrás da barra

// Braços pendurados: dedos para baixo, palma voltada para o corpo.
const mao = { dedos: v(0, -1, 0), palma: v(0, 0, -1) };
const PULSO_A_FRENTE = -MAO.palma * mao.palma.z; // o pulso fica um pouco à frente do centro da barra
const PULSO_ACIMA = -MAO.dedos * mao.dedos.y; // e acima dele

const ciclo = criarCiclo(
  { ida: 1.5, pausaFim: 0.5, volta: 1.5, pausaInicio: 0.5 },
  { ida: 'Subida', pausaFim: 'Em pé', volta: 'Descida', pausaInicio: 'Barra no chão' },
  { esforco: 'ida', travada: 0.4 },
);

/** Gira o vetor (y, z) para a frente em torno do quadril. */
const inclinar = (vetor, angulo) => ({
  y: vetor.y * Math.cos(angulo) - vetor.z * Math.sin(angulo),
  z: vetor.y * Math.sin(angulo) + vetor.z * Math.cos(angulo),
});

/** Dos dois pontos a r1 de `a` e r2 de `b`, o que fica mais atrás (menor z). */
function encontro(a, r1, b, r2) {
  const dy = b.y - a.y, dz = b.z - a.z;
  const d = clamp(Math.hypot(dy, dz), Math.abs(r1 - r2) + 1e-4, r1 + r2 - 1e-4);
  const uy = dy / (Math.hypot(dy, dz) || 1), uz = dz / (Math.hypot(dy, dz) || 1);
  const ao = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - ao * ao));
  const p1 = { y: a.y + uy * ao - uz * h, z: a.z + uz * ao + uy * h };
  const p2 = { y: a.y + uy * ao + uz * h, z: a.z + uz * ao - uy * h };
  return p1.z < p2.z ? p1 : p2;
}

/** Medidas do modelo usadas na solução, tiradas uma vez com ele em repouso. */
function medir(rig) {
  const quadril = rig._pos('Hips');
  const ombro = rig._pos('LeftArm');
  const coxa = rig._pos('LeftUpLeg');
  // O pé fica mais aberto que o quadril: de lado, a perna aparece um nada mais curta.
  const abertura = PES - Math.abs(coxa.x);
  const pernas = rig.comprimentos('perna', 1);
  const deLado = Math.sqrt(1 - (abertura / (pernas.l1 + pernas.l2)) ** 2);
  const l1 = pernas.l1 * deLado, l2 = pernas.l2 * deLado;
  const c = {
    l1, l2,
    tronco: Math.hypot(ombro.y - quadril.y, ombro.z - quadril.z),
    anguloTronco: Math.atan2(ombro.z - quadril.z, ombro.y - quadril.y),
    encaixe: { y: coxa.y - quadril.y, z: coxa.z - quadril.z }, // do quadril até a articulação da coxa
    braco: rig.alcance('braco', 1) * 0.992,
    dx: PEGADA - Math.abs(ombro.x),
    tornozelo: { y: rig.alturaTornozelo, z: rig._pos('LeftFoot').z },
    zMeioDoPe: zDosPes(rig) + MEIO_DO_PE,
    frenteCoxa: rig.medidas.frenteCoxa,
    frenteCanela: rig.medidas.frenteCanela,
  };

  // Em pé, no fim da subida: joelhos e quadril quase estendidos, ombros sobre o quadril.
  c.canelaTopo = CANELA_EM_PE;
  const joelho = { y: c.tornozelo.y + l2 * Math.cos(CANELA_EM_PE), z: c.tornozelo.z + l2 * Math.sin(CANELA_EM_PE) };
  const articulacao = { y: joelho.y + l1 * Math.cos(COXA_EM_PE), z: joelho.z - l1 * Math.sin(COXA_EM_PE) };
  const quadrilTopo = { y: articulacao.y - c.encaixe.y, z: articulacao.z - c.encaixe.z };
  const ombroDaConta = { y: quadrilTopo.y + (ombro.y - quadril.y), z: quadrilTopo.z + (ombro.z - quadril.z) };
  // Onde os ombros ficam de verdade nessa postura: o arco das costas os desloca um pouco em
  // relação à conta. A altura final da barra tem de sair dos ombros reais.
  const vida = rig.vida;
  rig.vida = undefined;
  rig.reiniciar();
  posicionarTronco(rig, { quadril: v(0, quadrilTopo.y, quadrilTopo.z - zDosPes(rig)), inclinacao: 0, extensao: 0.03, olhar: 0.35 });
  const real = rig.posicaoMundo('LeftArm').add(rig.posicaoMundo('RightArm')).multiplyScalar(0.5);
  rig.reiniciar();
  rig.vida = vida;
  c.ombroTopo = { y: real.y, z: real.z };
  c.desvio = { y: real.y - ombroDaConta.y, z: real.z - ombroDaConta.z };

  // Altura da barra em pé: braços estendidos, barra encostada na frente das coxas.
  let zBarra = c.zMeioDoPe;
  let altura = 0.8;
  for (let i = 0; i < 4; i++) {
    const dz = zBarra + PULSO_A_FRENTE - c.ombroTopo.z;
    altura = c.ombroTopo.y - Math.sqrt(Math.max(0, c.braco ** 2 - c.dx ** 2 - dz ** 2)) - PULSO_ACIMA;
    zBarra = Math.max(c.zMeioDoPe, frenteDoSegmento(articulacao, joelho, c.frenteCoxa, altura, 'ate') + RENTE);
  }
  c.alturaTopo = altura;
  c.zBarraTopo = zBarra; // em pé, a barra fica encostada na frente das coxas
  return c;
}

/**
 * Postura no ponto p da subida (0 = barra no chão, 1 = em pé), no plano de lado.
 * `desvio` é a diferença entre onde os ombros ficam de verdade e onde a conta os coloca
 * (a respiração e o arco das costas mexem neles); a solução compensa.
 */
function resolver(c, p, desvio = c.desvio) {
  // A barra sobe mais depressa no começo e chega devagar ao alto: perto do fim, poucos
  // centímetros de barra pedem muita extensão de quadril, e ela não pode sair num estalo.
  const altura = lerp(RAIO_ANILHA, c.alturaTopo, 1 - Math.pow(1 - p, 1.8));
  // as pernas estendem primeiro: a canela chega à vertical antes de a barra alcançar o joelho
  const canela = lerp(CANELA_NA_SAIDA, CANELA_NO_JOELHO, degrau(p, 0, 0.36)) + (c.canelaTopo - CANELA_NO_JOELHO) * degrau(p, 0.5, 1);
  const joelho = { y: c.tornozelo.y + c.l2 * Math.cos(canela), z: c.tornozelo.z + c.l2 * Math.sin(canela) };

  // Na segunda metade a barra já vai derivando para onde termina, na frente das coxas:
  // quando as coxas chegam, ela não precisa pular.
  const zLivre = lerp(c.zMeioDoPe, c.zBarraTopo, degrau(p, 0.45, 0.95));
  let zBarra = zLivre;
  let quadril, inclinacao, articulacao, ombroDaConta;
  for (let passo = 0; passo < 3; passo++) {
    // ombros um pouco à frente da barra na saída; em pé, ficam sobre o quadril
    const zPulso = zBarra + PULSO_A_FRENTE;
    const zOmbro = lerp(zPulso + 0.03, c.ombroTopo.z, degrau(p, 0.3, 1));
    const ombro = {
      y: altura + PULSO_ACIMA + Math.sqrt(Math.max(0, c.braco ** 2 - c.dx ** 2 - (zPulso - zOmbro) ** 2)),
      z: zOmbro,
    };
    ombroDaConta = ombro;
    // quadril: à distância do tronco a partir dos ombros e da coxa a partir do joelho
    const alvo = { y: ombro.y - desvio.y, z: ombro.z - desvio.z };
    inclinacao ??= 0.9;
    for (let i = 0; i < 5; i++) {
      const giro = inclinar(c.encaixe, inclinacao);
      quadril = encontro(alvo, c.tronco, { y: joelho.y - giro.y, z: joelho.z - giro.z }, c.l1);
      inclinacao = Math.atan2(alvo.z - quadril.z, alvo.y - quadril.y) - c.anguloTronco;
    }
    const giro = inclinar(c.encaixe, inclinacao);
    articulacao = { y: quadril.y + giro.y, z: quadril.z + giro.z };
    // a perna nunca estica até o fim: se a conta pedir, o quadril desce o que falta
    const esticada = Math.hypot(articulacao.y - c.tornozelo.y, articulacao.z - c.tornozelo.z) / (c.l1 + c.l2);
    if (esticada > 0.995) {
      const volta = 1 - 0.995 / esticada;
      const dy = (c.tornozelo.y - articulacao.y) * volta, dz = (c.tornozelo.z - articulacao.z) * volta;
      quadril = { y: quadril.y + dy, z: quadril.z + dz };
      articulacao = { y: articulacao.y + dy, z: articulacao.z + dz };
    }
    // a barra sobe rente às pernas; se a coxa ou a canela estiverem no caminho, ela contorna
    const pernas = Math.max(
      frenteDoSegmento(articulacao, joelho, c.frenteCoxa, altura, 'ate'),
      frenteDoSegmento(joelho, c.tornozelo, c.frenteCanela, altura, 'de'),
    );
    zBarra = Math.max(zLivre, pernas + RENTE);
  }
  return { quadril, inclinacao, ombro: ombroDaConta, barra: v(0, altura, zBarra) };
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
    return { grupo, barra, medidas: medir(rig) };
  },

  posar(rig, t, cena) {
    // o progresso passa um nada de 0 e de 1 quando o corpo assenta; a barra não entra no chão
    const p = clamp(ciclo.progresso(t, rig.vida), 0, 1);
    const c = cena.medidas;
    let sol = resolver(c, p);

    const postura = () => {
      posicionarTronco(rig, {
        quadril: v(0, sol.quadril.y, sol.quadril.z - zDosPes(rig)),
        inclinacao: sol.inclinacao,
        extensao: 0.03,
        olhar: 0.35,
      });
      pesNoChao(rig, { afastamento: PES, abertura: 0.15 });
    };

    // Primeira passada para ver onde os ombros ficaram de verdade (a respiração e o arco das
    // costas mexem neles); a segunda refaz a conta já compensando essa diferença, para os
    // braços ficarem estendidos sem tirar os pés do chão.
    postura();
    const ombro = rig.posicaoMundo('LeftArm').add(rig.posicaoMundo('RightArm')).multiplyScalar(0.5);
    // a primeira conta já descontava o desvio típico; soma-se o que ainda sobrou neste quadro
    sol = resolver(c, p, { y: c.desvio.y + ombro.y - sol.ombro.y, z: c.desvio.z + ombro.z - sol.ombro.z });
    rig.reiniciar();
    postura();

    // Perto do chão a altura da barra é a da conta (as anilhas encostam no piso). Mais acima,
    // vale a altura que os braços estendidos dão a partir dos ombros como eles ficaram: assim
    // as mãos nunca soltam a barra, mesmo quando as pernas chegam perto do limite.
    const ombroFinal = rig.posicaoMundo('LeftArm').add(rig.posicaoMundo('RightArm')).multiplyScalar(0.5);
    const zPulso = sol.barra.z + PULSO_A_FRENTE;
    const pelosBracos = ombroFinal.y - Math.sqrt(Math.max(0, c.braco ** 2 - c.dx ** 2 - (zPulso - ombroFinal.z) ** 2)) - PULSO_ACIMA;
    const centro = sol.barra.clone();
    centro.y = lerp(centro.y, pelosBracos, degrau(p, 0.6, 0.9));

    // no chão a barra está apoiada e nivelada; solta, passa a oscilar nas mãos
    const maos = maosNaBarra(rig, centro, PEGADA, clamp(p * 6, 0, 1));
    assentarBarra(cena.barra, maos);
    for (const lado of [1, -1]) rig.segurar(lado, maos[lado], v(lado * 0.3, 0.2, -1), mao);
  },
};
