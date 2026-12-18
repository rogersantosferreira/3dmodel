// Mede a superfície do corpo de um avatar em repouso, para os exercícios saberem
// onde encostar os equipamentos: banco nas costas, barra no peito, nos trapézios...
// Funciona com qualquer avatar, do manequim de peças rígidas a um personagem com pele.

import * as THREE from 'three';

const RAIO_BARRA = 0.0145;
const FOLGA = 0.004; // a barra apoiada encosta, sem entrar na pele
export const ESTACOES = 8; // divisões do perfil de cada segmento da perna

/**
 * @param {import('./rig.js').Rig} rig avatar em repouso, de pé na origem, olhando para +Z
 * @returns {object} medidas em metros
 *   costas, gluteos: quanto cada um fica para trás do plano z = 0
 *   alturaCostas, alturaGluteos: altura em que essas medidas foram tiradas
 *   peito: quanto o esterno fica à frente do plano z = 0
 *   rosto: ponto mais à frente da cabeça; nuca: ponto mais atrás dela
 *   trapezio: centro de uma barra apoiada nos trapézios, a partir do osso Spine2
 *   abdomen: centro de uma barra encostada no abdômen, a partir do osso Spine1
 *   frenteCoxa, frenteCanela: quanto a perna avança à frente do osso, em 9 pontos do quadril
 *     ao joelho e do joelho ao tornozelo; usado para a barra passar rente às pernas
 */
export function medirCorpo(rig) {
  const modelo = rig.modelo;
  modelo.updateMatrixWorld(true);

  const ombro = rig._pos('LeftArm');
  const quadril = rig._pos('Hips');
  const cabeca = rig._pos('Head');
  const coluna1 = rig._pos('Spine1');
  const coluna2 = rig._pos('Spine2');
  const alturaTrapezio = ombro.y + 0.045;
  const alturaAbdomen = quadril.y + 0.16;

  // Cada faixa guarda o ponto mais à frente e o mais atrás dentro de um intervalo de altura e largura.
  // As faixas do tronco ignoram o que pertence à cabeça (um rabo de cavalo não é as costas).
  const faixa = (de, ate, largura, comCabeca = false) => ({ de, ate, largura, comCabeca, frente: -Infinity, tras: Infinity, alturaTras: 0 });
  const faixas = {
    costas: faixa(ombro.y - 0.22, ombro.y - 0.04, 0.16),
    gluteos: faixa(quadril.y - 0.12, quadril.y + 0.04, 0.16),
    peito: faixa(ombro.y - 0.14, ombro.y - 0.07, 0.13),
    trapezio: faixa(alturaTrapezio - 0.02, alturaTrapezio + 0.02, 0.1),
    abdomen: faixa(alturaAbdomen - 0.025, alturaAbdomen + 0.025, 0.08),
    rosto: faixa(cabeca.y + 0.02, Infinity, Infinity, true),
  };
  const lista = Object.values(faixas);

  // Ossos do pescoço para cima, incluindo os do rosto.
  const daCabeca = new Set();
  rig.osso('Neck').traverse((o) => daCabeca.add(o));

  // Perfil da frente das pernas: maior avanço à frente do osso em cada trecho.
  const pernas = ['Left', 'Right'].map((l) => ({
    quadril: rig._pos(l + 'UpLeg'), joelho: rig._pos(l + 'Leg'), tornozelo: rig._pos(l + 'Foot'),
  }));
  const frenteCoxa = new Array(ESTACOES + 1).fill(0);
  const frenteCanela = new Array(ESTACOES + 1).fill(0);
  const anotar = (perfil, de, ate, ponto) => {
    const s = (de.y - ponto.y) / (de.y - ate.y);
    if (s < -0.06 || s > 1.06) return;
    const i = Math.min(ESTACOES, Math.max(0, Math.round(s * ESTACOES)));
    const avanco = ponto.z - (de.z + (ate.z - de.z) * Math.min(1, Math.max(0, s)));
    if (avanco > perfil[i]) perfil[i] = avanco;
  };

  const p = new THREE.Vector3();
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    // Cabelo e cílios (materiais com recorte por transparência) não contam como superfície do corpo.
    const materiaisDaMalha = [o.material].flat();
    if (materiaisDaMalha.every((m) => m.alphaTest > 0 || m.transparent)) return;

    // Um vértice é da cabeça se o osso que mais o influencia for de lá. Em um boneco de
    // peças rígidas, vale o osso em que a peça está presa.
    const { skinIndex, skinWeight } = o.geometry.attributes;
    const pele = o.isSkinnedMesh && skinIndex && skinWeight;
    let pecaDaCabeca = false;
    if (!pele) for (let a = o.parent; a; a = a.parent) if (daCabeca.has(a)) pecaDaCabeca = true;
    const ehDaCabeca = (i) => {
      if (!pele) return pecaDaCabeca;
      let maior = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, maior)) maior = k;
      return daCabeca.has(o.skeleton.bones[skinIndex.getComponent(i, maior)]);
    };

    const total = o.geometry.attributes.position.count;
    const pontos = new Float32Array(total * 3);
    for (let i = 0; i < total; i++) {
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
      pontos.set([p.x, p.y, p.z], i * 3);
      let cabeca = null; // calculado só quando preciso
      for (const f of lista) {
        if (p.y < f.de || p.y > f.ate || Math.abs(p.x) > f.largura) continue;
        if (!f.comCabeca && (cabeca ??= ehDaCabeca(i))) continue;
        if (p.z > f.frente) f.frente = p.z;
        if (p.z < f.tras) { f.tras = p.z; f.alturaTras = p.y; }
      }
    }

    // Pernas: percorre as arestas dos triângulos, ponto a ponto. Só os vértices não bastam,
    // porque uma malha pode ter poucos deles ao longo da coxa e da canela.
    const topo = Math.max(pernas[0].quadril.y, pernas[1].quadril.y) + 0.12;
    const indices = o.geometry.index?.array;
    const arestas = indices ? indices.length : total;
    for (let t = 0; t < arestas; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = (indices ? indices[t + k] : t + k) * 3;
        const b = (indices ? indices[t + ((k + 1) % 3)] : t + ((k + 1) % 3)) * 3;
        if (Math.min(pontos[a + 1], pontos[b + 1]) > topo) continue;
        const dx = pontos[b] - pontos[a], dy = pontos[b + 1] - pontos[a + 1], dz = pontos[b + 2] - pontos[a + 2];
        const passos = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.012));
        for (let s = 0; s <= passos; s++) {
          p.set(pontos[a] + (dx * s) / passos, pontos[a + 1] + (dy * s) / passos, pontos[a + 2] + (dz * s) / passos);
          for (const perna of pernas) {
            if (Math.abs(p.x - perna.joelho.x) > 0.115) continue;
            anotar(frenteCoxa, perna.quadril, perna.joelho, p);
            // perto do tornozelo o que avança é o pé, não a canela
            if (p.y > perna.tornozelo.y + 0.05) anotar(frenteCanela, perna.joelho, perna.tornozelo, p);
          }
        }
      }
    }
  });

  // Trechos sem medida (o último da canela, onde começa o pé) repetem o vizinho.
  for (const perfil of [frenteCoxa, frenteCanela]) {
    for (let i = 1; i <= ESTACOES; i++) if (perfil[i] === 0) perfil[i] = perfil[i - 1];
    for (let i = ESTACOES - 1; i >= 0; i--) if (perfil[i] === 0) perfil[i] = perfil[i + 1];
  }

  const medidas = {
    costas: -faixas.costas.tras,
    gluteos: -faixas.gluteos.tras,
    alturaCostas: ombro.y - 0.13,
    alturaGluteos: quadril.y - 0.04,
    peito: faixas.peito.frente,
    rosto: faixas.rosto.frente,
    nuca: -faixas.rosto.tras, // quanto a parte de trás da cabeça fica para trás do plano z = 0
    alturaNuca: faixas.rosto.alturaTras, // e a que altura fica esse ponto
    trapezio: [0, alturaTrapezio - coluna2.y, faixas.trapezio.tras - RAIO_BARRA - FOLGA - coluna2.z],
    abdomen: [0, alturaAbdomen - coluna1.y, faixas.abdomen.frente + RAIO_BARRA + FOLGA - coluna1.z],
    frenteCoxa,
    frenteCanela,
  };
  for (const [nome, valor] of Object.entries(medidas)) {
    if (![valor].flat().every(Number.isFinite)) throw new Error(`Não foi possível medir "${nome}" neste avatar.`);
  }
  return medidas;
}
