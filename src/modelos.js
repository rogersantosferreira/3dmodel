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
  { id: 'mulher', nome: 'Mulher', arquivo: './assets/modelos/mulher.glb' },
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
  if (modelo.musculos) {
    const musculos = criarMusculos(rig);
    rig.aoPosar.push(musculos.atualizar);
    rig.destacar = musculos.destacar;
  }
  rig.medidas = medirCorpo(rig);
  const atualizarRosto = criarRosto(rig); // só para modelos com ossos no rosto
  if (atualizarRosto) rig.aoPosar.push(atualizarRosto);
  const atualizarPele = suavizarArticulacoes(rig); // só para modelos com pele
  if (atualizarPele) rig.aoPosar.push(atualizarPele);
  return rig;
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
