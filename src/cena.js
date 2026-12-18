// Cena 3D: renderizador, luzes, piso, câmera e controles de girar e aproximar.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { materialDestaque, materiaisMetal } from './equipamentos.js';

/** Materiais que acompanham a cor de destaque do tema (ex.: articulações do avatar). */
export const materiaisDestaque = new Set([materialDestaque]);

export function criarCena(palco) {
  const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
  const tela = renderizador.domElement;
  tela.setAttribute('aria-label', 'Animação 3D do exercício. Arraste para girar, role ou pince para aproximar.');
  tela.setAttribute('role', 'img');
  palco.prepend(tela);

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderizador);
  // O mapa de ambiente vale só para os metais (reflexos); o resto usa as luzes abaixo.
  const reflexos = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  for (const material of materiaisMetal) {
    material.envMap = reflexos;
    material.envMapIntensity = 0.9;
  }

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(2.4, 1.6, 2.5);

  cena.add(new THREE.HemisphereLight(0xffffff, 0x8a94a3, 1.15));
  const sol = new THREE.DirectionalLight(0xffffff, 2.0);
  sol.position.set(2.2, 4.5, 2.8);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.left = -2.6;
  sol.shadow.camera.right = 2.6;
  sol.shadow.camera.top = 2.6;
  sol.shadow.camera.bottom = -2.6;
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 12;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  cena.add(sol);

  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(2.7, 96),
    new THREE.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 1, metalness: 0 }),
  );
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  cena.add(piso);

  const borda = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 2.73, 96),
    new THREE.MeshBasicMaterial({ color: 0x0d7a8c }),
  );
  borda.rotation.x = -Math.PI / 2;
  borda.position.y = 0.001;
  cena.add(borda);

  const controles = new OrbitControls(camera, tela);
  controles.enableDamping = true;
  controles.dampingFactor = 0.08;
  controles.minDistance = 1.1;
  controles.maxDistance = 11;
  controles.maxPolarAngle = Math.PI / 2 - 0.04; // não deixa a câmera passar para baixo do piso
  controles.zoomSpeed = 0.9;
  controles.rotateSpeed = 0.85;

  // As cores do piso e dos detalhes seguem o tema claro ou escuro da página.
  function aplicarTema() {
    const estilo = getComputedStyle(document.documentElement);
    const cor = (nome, reserva) => estilo.getPropertyValue(nome).trim() || reserva;
    piso.material.color.set(cor('--piso', '#dfe5ec'));
    borda.material.color.set(cor('--destaque', '#0d7a8c'));
    for (const material of materiaisDestaque) material.color.set(cor('--destaque', '#0d7a8c'));
  }
  aplicarTema();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);
  new MutationObserver(aplicarTema).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Título (em cima) e controles (embaixo) ficam sobre o palco; o exercício é
  // centralizado na faixa livre entre os dois.
  const cabecalho = palco.querySelector('.cabecalho');
  const barraControles = palco.querySelector('.controles');
  let fracaoLivre = 1;
  let vistaAtual = null; // último ângulo pronto escolhido, enquanto a pessoa não mexer na câmera

  function ajustarTamanho() {
    const largura = Math.max(1, palco.clientWidth);
    const altura = Math.max(1, palco.clientHeight);
    const emCima = cabecalho ? cabecalho.offsetTop + cabecalho.offsetHeight : 0;
    const embaixo = barraControles ? altura - barraControles.offsetTop : 0;
    fracaoLivre = Math.max(0.25, (altura - emCima - embaixo) / altura);
    renderizador.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.setViewOffset(largura, altura, 0, (embaixo - emCima) / 2, largura, altura);
    camera.updateProjectionMatrix();
    if (vistaAtual) irPara(vistaAtual.posicao, vistaAtual.alvo, false);
    renderizador.render(cena, camera); // redesenha já, para não piscar ao redimensionar
  }

  // Movimento suave da câmera entre os ângulos prontos.
  let viagem = null;

  /** Em telas estreitas ou baixas a câmera recua para o exercício continuar inteiro no quadro. */
  function enquadrar(posicao, alvo) {
    const fator = Math.min(2.4, Math.max(1, 0.95 / camera.aspect, 0.6 / fracaoLivre));
    return alvo.clone().add(posicao.clone().sub(alvo).multiplyScalar(fator));
  }

  function irPara(posicao, alvo, animar = true) {
    vistaAtual = { posicao, alvo };
    const destinoAlvo = new THREE.Vector3(...alvo);
    const destino = enquadrar(new THREE.Vector3(...posicao), destinoAlvo);
    if (!animar) {
      camera.position.copy(destino);
      controles.target.copy(destinoAlvo);
      controles.update();
      viagem = null;
      return;
    }
    viagem = {
      t: 0,
      dePosicao: camera.position.clone(),
      deAlvo: controles.target.clone(),
      paraPosicao: destino,
      paraAlvo: destinoAlvo,
    };
  }
  /** Coloca a câmera em um ponto qualquer, fora dos ângulos prontos. */
  function cameraLivre(posicao, alvo) {
    viagem = null;
    vistaAtual = null;
    camera.position.set(...posicao);
    controles.target.set(...alvo);
    controles.update();
  }

  const mexeu = () => { viagem = null; vistaAtual = null; };
  tela.addEventListener('pointerdown', mexeu);
  tela.addEventListener('wheel', mexeu, { passive: true });

  new ResizeObserver(ajustarTamanho).observe(palco);
  ajustarTamanho();

  function desenhar(dt) {
    if (viagem) {
      viagem.t = Math.min(1, viagem.t + dt / 0.6);
      const k = viagem.t * viagem.t * (3 - 2 * viagem.t);
      camera.position.lerpVectors(viagem.dePosicao, viagem.paraPosicao, k);
      controles.target.lerpVectors(viagem.deAlvo, viagem.paraAlvo, k);
      if (viagem.t >= 1) viagem = null;
    }
    controles.update();
    renderizador.render(cena, camera);
  }

  return { cena, camera, controles, renderizador, irPara, cameraLivre, desenhar, aplicarTema };
}
