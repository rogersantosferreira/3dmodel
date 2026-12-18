// Cena 3D: renderizador, luzes, piso, câmera e controles de girar e aproximar.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { materialDestaque } from './equipamentos.js';

/** Materiais que acompanham a cor de destaque do tema (ex.: articulações do avatar). */
export const materiaisDestaque = new Set([materialDestaque]);

/**
 * Piso emborrachado de academia, em placas de 1 m: grânulos claros e escuros, juntas
 * entre as placas e brilho irregular. Desenhado na hora, sem arquivo de imagem.
 */
function criarTexturasDoPiso() {
  const LADO = 1024; // cobre 2 m x 2 m (4 placas)
  const tela = (pintar) => {
    const c = document.createElement('canvas');
    c.width = c.height = LADO;
    pintar(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.7, 2.7); // o disco tem 5,4 m de diâmetro
    t.anisotropy = 8;
    return t;
  };
  // sorteio repetível, para o piso ser sempre o mesmo
  let semente = 20240;
  const sorte = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);
  const granulos = (ctx, quantos, tons) => {
    for (let i = 0; i < quantos; i++) {
      ctx.fillStyle = tons[Math.floor(sorte() * tons.length)];
      const r = 0.6 + sorte() * 1.7;
      ctx.beginPath();
      ctx.ellipse(sorte() * LADO, sorte() * LADO, r, r * (0.6 + sorte() * 0.6), sorte() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const juntas = (ctx, cor, largura) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    for (const p of [0, LADO / 2, LADO]) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, LADO); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(LADO, p); ctx.stroke();
    }
  };
  const cor = tela((ctx) => {
    ctx.fillStyle = '#f2f2f2'; // multiplicado pela cor do tema
    ctx.fillRect(0, 0, LADO, LADO);
    granulos(ctx, 26000, ['#ffffff', '#e2e2e2', '#d0d0d0', '#c0c4c8', '#fafafa']);
    juntas(ctx, 'rgba(60, 66, 74, 0.55)', 3);
  });
  cor.colorSpace = THREE.SRGBColorSpace;
  const rugosidade = tela((ctx) => {
    ctx.fillStyle = '#c8c8c8'; // canal verde = rugosidade
    ctx.fillRect(0, 0, LADO, LADO);
    granulos(ctx, 14000, ['#b0b0b0', '#dcdcdc', '#a2a2a2', '#e8e8e8']);
    juntas(ctx, '#ffffff', 4);
  });
  const relevo = tela((ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, LADO, LADO);
    granulos(ctx, 16000, ['#8c8c8c', '#747474', '#969696']);
    juntas(ctx, '#202020', 5);
  });
  return { cor, rugosidade, relevo };
}

export function criarCena(palco) {
  const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = THREE.PCFShadowMap; // aceita sombra com borda suave (shadow.radius)
  // Curva de filme: preserva detalhe nas áreas claras e dá contraste mais natural que o corte seco.
  renderizador.toneMapping = THREE.ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 0.88;
  const tela = renderizador.domElement;
  tela.setAttribute('aria-label', 'Animação 3D do exercício. Arraste para girar, role ou pince para aproximar.');
  tela.setAttribute('role', 'img');
  palco.prepend(tela);

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderizador);
  // Luz de ambiente: um estúdio com painéis de luz, que ilumina tudo de todos os lados
  // e aparece refletido nos metais, na pele e no piso.
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  cena.environmentIntensity = 0.26;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(2.4, 1.6, 2.5);

  // Três pontos de luz, como em estúdio: principal (quente, com sombra), contraluz (fria,
  // recorta a silhueta) e o preenchimento, que vem do ambiente.
  const sol = new THREE.DirectionalLight(0xfff1e0, 3.3);
  sol.position.set(2.4, 4.6, 2.9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 5;
  sol.shadow.camera.left = -2.6;
  sol.shadow.camera.right = 2.6;
  sol.shadow.camera.top = 2.6;
  sol.shadow.camera.bottom = -2.6;
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 12;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  cena.add(sol);
  const contraluz = new THREE.DirectionalLight(0xcfe2ff, 1.1);
  contraluz.position.set(-3.2, 3.4, -3.6);
  cena.add(contraluz);

  const texturasPiso = criarTexturasDoPiso();
  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(2.7, 96),
    new THREE.MeshStandardMaterial({
      color: 0xdfe5ec, metalness: 0, roughness: 1,
      map: texturasPiso.cor, roughnessMap: texturasPiso.rugosidade, bumpMap: texturasPiso.relevo, bumpScale: 0.6,
    }),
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
