// Mede a superfície do corpo de um avatar em repouso, para os exercícios saberem
// onde encostar os equipamentos: banco nas costas, barra no peito, nos trapézios...
// Funciona com qualquer avatar, do manequim de peças rígidas a um personagem com pele.

import * as THREE from 'three';

const RAIO_BARRA = 0.0145;

/**
 * @param {import('./rig.js').Rig} rig avatar em repouso, de pé na origem, olhando para +Z
 * @returns {object} medidas em metros
 *   costas, gluteos: quanto cada um fica para trás do plano z = 0
 *   alturaCostas, alturaGluteos: altura em que essas medidas foram tiradas
 *   peito: quanto o esterno fica à frente do plano z = 0
 *   rosto: ponto mais à frente da cabeça
 *   trapezio: centro de uma barra apoiada nos trapézios, a partir do osso Spine2
 *   abdomen: centro de uma barra encostada no abdômen, a partir do osso Spine1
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
  const faixa = (de, ate, largura, comCabeca = false) => ({ de, ate, largura, comCabeca, frente: -Infinity, tras: Infinity });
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
    for (let i = 0; i < total; i++) {
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
      let cabeca = null; // calculado só quando preciso
      for (const f of lista) {
        if (p.y < f.de || p.y > f.ate || Math.abs(p.x) > f.largura) continue;
        if (!f.comCabeca && (cabeca ??= ehDaCabeca(i))) continue;
        if (p.z > f.frente) f.frente = p.z;
        if (p.z < f.tras) f.tras = p.z;
      }
    }
  });

  const medidas = {
    costas: -faixas.costas.tras,
    gluteos: -faixas.gluteos.tras,
    alturaCostas: ombro.y - 0.13,
    alturaGluteos: quadril.y - 0.04,
    peito: faixas.peito.frente,
    rosto: faixas.rosto.frente,
    trapezio: [0, alturaTrapezio - coluna2.y, faixas.trapezio.tras - RAIO_BARRA - coluna2.z],
    abdomen: [0, alturaAbdomen - coluna1.y, faixas.abdomen.frente + RAIO_BARRA - coluna1.z],
  };
  for (const [nome, valor] of Object.entries(medidas)) {
    if (![valor].flat().every(Number.isFinite)) throw new Error(`Não foi possível medir "${nome}" neste avatar.`);
  }
  return medidas;
}
