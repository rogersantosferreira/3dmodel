// Manequim próprio do projeto, gerado por código: não depende de nenhum arquivo 3D.
//
// É um boneco articulado de peças rígidas (como um manequim de desenho), com o
// esqueleto no mesmo padrão de nomes que o rig espera: Hips, Spine, LeftArm,
// LeftForeArm, LeftHand, LeftUpLeg... Em repouso fica em pose T, de pé na origem,
// olhando para +Z, com o lado esquerdo em +X. Medidas em metros.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const Y = new THREE.Vector3(0, 1, 0);
const ESFERA = new THREE.SphereGeometry(1, 28, 18);

// Proporções de um adulto de cerca de 1,77 m.
const P = {
  quadril: 0.99, // altura do centro da bacia
  coluna: [0.1, 0.12, 0.12], // Hips > Spine > Spine1 > Spine2
  pescoco: 0.15, // Spine2 > Neck
  cabeca: 0.09, // Neck > Head
  clavicula: { x: 0.05, y: 0.095 }, // Spine2 > Shoulder
  ombro: 0.14, // Shoulder > Arm
  braco: 0.3,
  antebraco: 0.26,
  bacia: { x: 0.095, y: -0.06 }, // Hips > UpLeg
  coxa: 0.43,
  canela: 0.42,
  tornozelo: 0.08, // altura do tornozelo com o pé no chão
};

// Dedos da mão esquerda: [nome, distância do pulso, posição ao longo da palma, falanges, raio]
const DEDOS = [
  ['Index', 0.088, 0.021, [0.036, 0.023, 0.019], 0.0092],
  ['Middle', 0.09, 0, [0.04, 0.026, 0.02], 0.0096],
  ['Ring', 0.086, -0.021, [0.037, 0.024, 0.019], 0.009],
  ['Pinky', 0.078, -0.041, [0.029, 0.019, 0.017], 0.0082],
];
const POLEGAR = { base: [0.024, -0.006, 0.034], direcao: [0.55, -0.12, 0.8], falanges: [0.042, 0.03, 0.025], raio: 0.0105 };

/**
 * Distâncias da superfície do corpo que os exercícios usam para encostar
 * equipamentos (banco nas costas, barra no peito, barra nos trapézios...).
 */
export const MEDIDAS_MANEQUIM = {
  costas: 0.111, // da coluna até a superfície das costas
  peito: 0.122, // da coluna até a frente do peito, onde a barra toca no supino
  trapezio: [0, 0.14, -0.093], // apoio da barra no agachamento, a partir do osso Spine2
  abdomen: [0, -0.06, 0.119], // onde a barra encosta na remada, a partir do osso Spine1
};

/**
 * @param {{corpo: THREE.Material, articulacao: THREE.Material}} materiais
 * @returns {THREE.Group} o manequim; `userData.medidas` leva as MEDIDAS_MANEQUIM
 */
export function criarManequim({ corpo, articulacao }) {
  const raiz = new THREE.Group();
  raiz.name = 'manequim';
  raiz.userData.medidas = MEDIDAS_MANEQUIM;

  function osso(nome, pai, x, y, z) {
    const b = new THREE.Bone();
    b.name = nome;
    b.position.set(x, y, z);
    (pai ?? raiz).add(b);
    return b;
  }

  function pronto(malha, pai) {
    malha.castShadow = true;
    malha.receiveShadow = true;
    pai.add(malha);
    return malha;
  }

  /** Esfera ou elipsoide. */
  function bola(pai, material, raios, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(ESFERA, material);
    if (typeof raios === 'number') m.scale.setScalar(raios);
    else m.scale.set(...raios);
    m.position.set(x, y, z);
    return pronto(m, pai);
  }

  /** Segmento arredondado entre dois pontos, com um raio em cada ponta. */
  function segmento(pai, material, de, ate, raioDe, raioAte) {
    const a = new THREE.Vector3(...de);
    const b = new THREE.Vector3(...ate);
    const eixo = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(raioAte, raioDe, eixo.length(), 24, 1, true), material);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y, eixo.clone().normalize());
    pronto(m, pai);
    bola(pai, material, raioDe, ...de);
    bola(pai, material, raioAte, ...ate);
  }

  function caixa(pai, material, largura, altura, profundidade, x, y, z, raio = 0.012) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(largura, altura, profundidade, 3, raio), material);
    m.position.set(x, y, z);
    return pronto(m, pai);
  }

  // ---------- Tronco e cabeça ----------
  const quadril = osso('Hips', null, 0, P.quadril, 0);
  bola(quadril, corpo, [0.175, 0.11, 0.115], 0, -0.01, 0);

  const coluna = osso('Spine', quadril, 0, P.coluna[0], 0);
  bola(coluna, articulacao, [0.135, 0.105, 0.105], 0, 0.03, 0.004); // abdômen

  const coluna1 = osso('Spine1', coluna, 0, P.coluna[1], 0);
  const coluna2 = osso('Spine2', coluna1, 0, P.coluna[2], 0);

  // Tórax: perfil torneado (cintura estreita, peito largo) e achatado de frente para trás.
  const perfil = new THREE.SplineCurve(
    [
      [0, -0.21], [0.08, -0.2], [0.113, -0.15], [0.14, -0.08], [0.17, 0],
      [0.184, 0.06], [0.182, 0.1], [0.15, 0.135], [0.085, 0.155], [0, 0.16],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
  ).getPoints(28);
  for (const ponto of perfil) ponto.x = Math.max(0, ponto.x);
  const torax = pronto(new THREE.Mesh(new THREE.LatheGeometry(perfil, 36), corpo), coluna2);
  torax.scale.z = 0.66;
  torax.position.z = 0.01;

  const pescoco = osso('Neck', coluna2, 0, P.pescoco, 0);
  segmento(pescoco, articulacao, [0, -0.02, 0], [0, 0.09, 0.005], 0.054, 0.048);

  const cabeca = osso('Head', pescoco, 0, P.cabeca, 0);
  bola(cabeca, corpo, [0.092, 0.118, 0.102], 0, 0.085, 0.008);
  bola(cabeca, articulacao, [0.074, 0.04, 0.073], 0, 0.1, 0.047); // viseira: mostra para onde o manequim olha
  osso('HeadTop_End', cabeca, 0, 0.2, 0);

  // ---------- Braços e pernas (s = +1 esquerdo, -1 direito) ----------
  for (const [lado, s] of [['Left', 1], ['Right', -1]]) {
    const clavicula = osso(`${lado}Shoulder`, coluna2, s * P.clavicula.x, P.clavicula.y, 0);
    const braco = osso(`${lado}Arm`, clavicula, s * P.ombro, 0, 0);
    bola(braco, articulacao, 0.066);
    segmento(braco, corpo, [s * 0.03, 0, 0], [s * P.braco, 0, 0], 0.058, 0.045);

    const antebraco = osso(`${lado}ForeArm`, braco, s * P.braco, 0, 0);
    bola(antebraco, articulacao, 0.048);
    segmento(antebraco, corpo, [s * 0.02, 0, 0], [s * P.antebraco, 0, 0], 0.046, 0.032);

    const mao = osso(`${lado}Hand`, antebraco, s * P.antebraco, 0, 0);
    bola(mao, articulacao, 0.033);
    caixa(mao, corpo, 0.076, 0.026, 0.088, s * 0.052, 0, -0.01, 0.011); // palma

    for (const [nome, distancia, z, falanges, raio] of DEDOS) {
      let pai = mao;
      let x = distancia;
      let zz = z;
      falanges.forEach((comprimento, i) => {
        const falange = osso(`${lado}Hand${nome}${i + 1}`, pai, s * x, 0, zz);
        bola(falange, articulacao, raio * 1.12);
        segmento(falange, corpo, [0, 0, 0], [s * comprimento, 0, 0], raio, raio * 0.94);
        pai = falange;
        x = comprimento;
        zz = 0;
      });
      osso(`${lado}Hand${nome}4`, pai, s * x, 0, 0);
    }

    const direcao = new THREE.Vector3(s * POLEGAR.direcao[0], POLEGAR.direcao[1], POLEGAR.direcao[2]).normalize();
    let pai = mao;
    let posicao = new THREE.Vector3(s * POLEGAR.base[0], POLEGAR.base[1], POLEGAR.base[2]);
    POLEGAR.falanges.forEach((comprimento, i) => {
      const falange = osso(`${lado}HandThumb${i + 1}`, pai, posicao.x, posicao.y, posicao.z);
      const ponta = direcao.clone().multiplyScalar(comprimento);
      bola(falange, articulacao, POLEGAR.raio * 1.12);
      segmento(falange, corpo, [0, 0, 0], ponta.toArray(), POLEGAR.raio, POLEGAR.raio * 0.94);
      pai = falange;
      posicao = ponta;
    });
    osso(`${lado}HandThumb4`, pai, posicao.x, posicao.y, posicao.z);

    const coxa = osso(`${lado}UpLeg`, quadril, s * P.bacia.x, P.bacia.y, 0);
    bola(coxa, articulacao, 0.09);
    segmento(coxa, corpo, [0, -0.02, 0], [0, -P.coxa, 0], 0.092, 0.064);

    const canela = osso(`${lado}Leg`, coxa, 0, -P.coxa, 0);
    bola(canela, articulacao, 0.065);
    segmento(canela, corpo, [0, -0.02, 0], [0, -P.canela, 0], 0.062, 0.041);

    const pe = osso(`${lado}Foot`, canela, 0, -P.canela, 0);
    bola(pe, articulacao, 0.044);
    caixa(pe, corpo, 0.092, 0.06, 0.185, 0, -(P.tornozelo - 0.03), 0.0225, 0.02);

    const dedosDoPe = osso(`${lado}ToeBase`, pe, 0, -(P.tornozelo - 0.02), 0.115);
    caixa(dedosDoPe, corpo, 0.092, 0.04, 0.085, 0, 0, 0.035, 0.016);
    osso(`${lado}Toe_End`, dedosDoPe, 0, 0, 0.078);
  }

  return raiz;
}
