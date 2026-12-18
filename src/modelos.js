// Modelos disponíveis no visualizador e como cada um é criado ou carregado.
//
// Para acrescentar um personagem seu: exporte em GLB, com os ossos nos nomes do
// padrão Mixamo (Hips, Spine, Spine1, Spine2, Neck, Head, LeftArm, LeftForeArm,
// LeftHand, LeftUpLeg, LeftLeg, LeftFoot, LeftToeBase, dedos LeftHandIndex1...),
// de pé na origem e olhando para +Z, e inclua uma linha na lista abaixo.

import * as THREE from 'three';
import { Rig } from './rig.js';
import { criarManequim } from './manequim.js';
import { medirCorpo } from './medidas.js';
import { suavizarArticulacoes } from './pele.js';
import { criarMusculos } from './musculos.js';
import { criarRosto } from './vida.js';

export const MODELOS = [
  { id: 'manequim', nome: 'Manequim' },
  { id: 'homem', nome: 'Homem', arquivo: './assets/modelos/homem.glb' },
  // coque: o rabo de cavalo original desce pelas costas e atravessaria a barra no agachamento
  { id: 'mulher', nome: 'Mulher', arquivo: './assets/modelos/mulher.glb', coque: true },
  { id: 'musculos', nome: 'Músculos', musculos: true },
];

const prontos = new Map(); // id -> Promise<Rig>

/** Uma página hospedada em outro lugar pode trocar o endereço: <meta name="modelo:homem" content="url">. */
function endereco(modelo) {
  return document.querySelector(`meta[name="modelo:${modelo.id}"]`)?.content || modelo.arquivo;
}

async function criar(modelo, materiais) {
  let objeto;
  if (modelo.musculos) {
    // estrutura fina, em tom de osso, que os músculos vão vestir
    const osso = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.7, metalness: 0 });
    const cartilagem = new THREE.MeshStandardMaterial({ color: 0xcfc7b8, roughness: 0.7, metalness: 0 });
    objeto = criarManequim({ corpo: osso, articulacao: cartilagem, nucleo: true });
  } else if (!modelo.arquivo) {
    objeto = criarManequim(materiais);
  } else {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(endereco(modelo));
    objeto = gltf.scene;
    objeto.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false; // a pose muda muito em relação à pose de repouso
      // cabelo e cílios são recortes: a borda fica suave com o serrilhado tratado por cobertura
      if (o.material.alphaTest > 0) o.material.alphaToCoverage = true;
    });
  }
  objeto.name = modelo.id;
  const rig = new Rig(objeto);
  if (modelo.coque) prenderCabelo(rig);
  if (modelo.musculos) {
    const musculos = criarMusculos(rig);
    rig.aoPosar.push(musculos.atualizar);
    rig.destacar = musculos.destacar;
  }
  rig.medidas = medirCorpo(rig);
  if (modelo.musculos) {
    // os músculos engrossam ao contrair: as pernas ocupam mais espaço do que em repouso
    for (const perfil of ['frenteCoxa', 'frenteCanela']) rig.medidas[perfil] = rig.medidas[perfil].map((x) => x * 1.25);
  }
  const atualizarRosto = criarRosto(rig); // só para modelos com ossos no rosto
  if (atualizarRosto) rig.aoPosar.push(atualizarRosto);
  const atualizarPele = suavizarArticulacoes(rig); // só para modelos com pele
  if (atualizarPele) rig.aoPosar.push(atualizarPele);
  return rig;
}

/**
 * Recolhe em um coque o cabelo que desce abaixo da nuca. Cabelo solto não é simulado:
 * ele atravessaria uma barra apoiada nos ombros.
 */
function prenderCabelo(rig) {
  const cabeca = rig.osso('Head');
  const nuca = rig._pos('Neck');
  // o osso da cabeça fica na base do crânio: o coque vai bem acima dele, no alto e atrás
  const centro = rig._pos('Head').add(new THREE.Vector3(0, 0.172, -0.088));
  const limiteDaNuca = rig._pos('Head').z - 0.092;
  rig.modelo.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  // Os fios soltos são recortes com transparência, presos a vários ossos: valem todos os
  // vértices dessas partes, seja qual for o osso.
  const fios = new Map(); // atributo de posição -> vértices usados por partes de cabelo
  rig.modelo.traverse((o) => {
    if (!o.isSkinnedMesh || !(o.material.alphaTest > 0)) return;
    const usados = fios.get(o.geometry.attributes.position) ?? new Set();
    const indices = o.geometry.index?.array ?? [];
    const { start, count } = o.geometry.drawRange.count === Infinity ? { start: 0, count: indices.length } : o.geometry.drawRange;
    for (let i = start; i < start + count; i++) usados.add(indices[i]);
    fios.set(o.geometry.attributes.position, usados);
  });
  const feitas = new Set();
  rig.modelo.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = o.geometry.attributes;
    if (feitas.has(position)) return; // as partes da malha compartilham os mesmos vértices
    feitas.add(position);
    const cabelo = fios.get(position);
    // de coordenadas do mundo para as da malha, para vértices presos à cabeça
    const i = o.skeleton.bones.indexOf(cabeca);
    if (i < 0) return;
    const paraMundo = new THREE.Matrix4().multiplyMatrices(cabeca.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix);
    const paraMalha = paraMundo.clone().invert();
    for (let v = 0; v < position.count; v++) {
      let maior = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(v, k) > skinWeight.getComponent(v, maior)) maior = k;
      if (o.skeleton.bones[skinIndex.getComponent(v, maior)] !== cabeca && !cabelo?.has(v)) continue;
      p.fromBufferAttribute(position, v).applyMatrix4(paraMundo);
      if (p.y <= nuca.y + 0.008 && p.z <= nuca.z - 0.045) {
        // o que pende atrás, abaixo da nuca, sobe para o coque
        p.sub(centro).multiplyScalar(0.14).add(centro);
      } else if (p.y < rig._pos('Head').y + 0.05 && p.z < limiteDaNuca) {
        // o volume de cabelo na nuca fica rente à cabeça, como cabelo preso
        p.z = limiteDaNuca + (p.z - limiteDaNuca) * 0.15;
      } else {
        continue;
      }
      p.applyMatrix4(paraMalha);
      position.setXYZ(v, p.x, p.y, p.z);
    }
    position.needsUpdate = true;
  });
}

/**
 * Devolve o rig do modelo pedido, criando ou baixando na primeira vez.
 * @param {string} id um dos ids de MODELOS
 * @param {{corpo: THREE.Material, articulacao: THREE.Material}} materiais usados pelo manequim
 * @returns {Promise<Rig>}
 */
export function obterModelo(id, materiais) {
  const modelo = MODELOS.find((m) => m.id === id);
  if (!modelo) return Promise.reject(new Error(`Modelo desconhecido: ${id}`));
  if (!prontos.has(id)) {
    const promessa = criar(modelo, materiais);
    promessa.catch(() => prontos.delete(id)); // permite tentar de novo depois de uma falha
    prontos.set(id, promessa);
  }
  return prontos.get(id);
}
