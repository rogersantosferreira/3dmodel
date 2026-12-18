// Corrige o "amassado" da pele nas articulações de modelos com malha contínua.
//
// A pele de um personagem acompanha os ossos por uma média ponderada. Quando um osso
// gira muito (um braço erguido acima da cabeça gira mais de 130°), a média entre
// "tronco parado" e "braço girado" achata a malha no meio do caminho: o ombro some.
//
// Solução: para cada articulação, um osso auxiliar que gira a metade do que o membro
// gira. A pele da região de transição passa a acompanhar tronco > auxiliar > membro,
// em dois passos pequenos em vez de um grande, e mantém o volume.

import * as THREE from 'three';

const ARTICULACOES = [
  'LeftArm', 'RightArm', // ombros
  'LeftForeArm', 'RightForeArm', // cotovelos
  'LeftUpLeg', 'RightUpLeg', // quadris
  'LeftLeg', 'RightLeg', // joelhos
];

/**
 * Cria os ossos auxiliares e redistribui os pesos da pele.
 * @param {import('./rig.js').Rig} rig
 * @returns {(() => void) | null} função que atualiza os auxiliares depois de cada pose,
 *   ou null se o modelo não tem pele (o manequim é de peças rígidas)
 */
export function suavizarArticulacoes(rig) {
  const malhas = [];
  rig.modelo.traverse((o) => { if (o.isSkinnedMesh) malhas.push(o); });
  if (malhas.length === 0) return null;

  const auxiliares = [];
  for (const nome of ARTICULACOES) {
    const osso = rig.ossos.get(nome);
    if (!osso) continue;
    const aux = new THREE.Bone();
    aux.name = `${nome}Meio`;
    aux.position.copy(osso.position);
    aux.quaternion.copy(osso.quaternion);
    aux.scale.copy(osso.scale);
    osso.parent.add(aux);
    auxiliares.push({ osso, aux, repouso: osso.quaternion.clone(), ramo: null });
  }
  // "Ramo" é tudo o que pende de cada articulação (inclui auxiliares de articulações mais abaixo).
  for (const a of auxiliares) {
    a.ramo = new Set();
    a.osso.traverse((o) => a.ramo.add(o));
  }

  for (const antigo of new Set(malhas.map((m) => m.skeleton))) {
    const ossos = antigo.bones.slice();
    const inversas = antigo.boneInverses.map((m) => m.clone());
    const usados = [];
    for (const a of auxiliares) {
      const i = antigo.bones.indexOf(a.osso);
      if (i < 0) continue;
      ossos.push(a.aux);
      inversas.push(antigo.boneInverses[i].clone()); // em repouso, o auxiliar coincide com o osso
      usados.push({ ...a, indice: ossos.length - 1 });
    }
    const novo = new THREE.Skeleton(ossos, inversas);
    for (const malha of malhas.filter((m) => m.skeleton === antigo)) {
      redistribuirPesos(malha.geometry, ossos, usados);
      malha.bind(novo, malha.bindMatrix);
    }
  }

  rig.modelo.updateMatrixWorld(true);
  for (const a of auxiliares) rig.registrarOsso(a.aux);

  const delta = new THREE.Quaternion();
  const meio = new THREE.Quaternion();
  return () => {
    for (const a of auxiliares) {
      // rotação do osso em relação ao repouso, no espaço do pai; o auxiliar faz metade dela
      delta.copy(a.repouso).invert().premultiply(a.osso.quaternion);
      if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
      meio.identity().slerp(delta, 0.5);
      a.aux.quaternion.copy(meio).multiply(a.repouso);
      a.aux.position.copy(a.osso.position);
    }
  };
}

/**
 * Em cada vértice que mistura "lado do membro" e "lado do tronco" de uma articulação,
 * passa a mistura pelo osso auxiliar: tronco > auxiliar > membro.
 */
function redistribuirPesos(geometria, ossos, auxiliares) {
  const { skinIndex, skinWeight } = geometria.attributes;
  const total = skinIndex.count;
  const novosIndices = new Uint16Array(total * 4);
  const novosPesos = new Float32Array(total * 4);

  for (let v = 0; v < total; v++) {
    let pares = [];
    for (let k = 0; k < 4; k++) {
      const peso = skinWeight.getComponent(v, k);
      if (peso > 1e-5) pares.push({ i: skinIndex.getComponent(v, k), peso });
    }

    for (const a of auxiliares) {
      let membro = 0;
      let tronco = 0;
      for (const p of pares) {
        if (a.ramo.has(ossos[p.i])) membro += p.peso;
        else tronco += p.peso;
      }
      if (membro < 1e-4 || tronco < 1e-4) continue;
      const soma = membro + tronco;
      const u = membro / soma; // 0 = só tronco, 1 = só membro
      const escalaTronco = u < 0.5 ? (1 - 2 * u) / (1 - u) : 0;
      const escalaMembro = u > 0.5 ? (2 * u - 1) / u : 0;
      for (const p of pares) p.peso *= a.ramo.has(ossos[p.i]) ? escalaMembro : escalaTronco;
      pares = pares.filter((p) => p.peso > 1e-5);
      pares.push({ i: a.indice, peso: soma * (1 - Math.abs(2 * u - 1)) });
    }

    pares.sort((x, y) => y.peso - x.peso);
    pares.length = Math.min(pares.length, 4);
    const soma = pares.reduce((s, p) => s + p.peso, 0) || 1;
    pares.forEach((p, k) => {
      novosIndices[v * 4 + k] = p.i;
      novosPesos[v * 4 + k] = p.peso / soma;
    });
  }

  geometria.setAttribute('skinIndex', new THREE.BufferAttribute(novosIndices, 4));
  geometria.setAttribute('skinWeight', new THREE.BufferAttribute(novosPesos, 4));
}
