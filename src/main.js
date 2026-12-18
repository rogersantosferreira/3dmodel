// Liga a cena 3D, o avatar, os exercícios e os controles da página.

import * as THREE from 'three';
import { criarCena, materiaisDestaque } from './cena.js';
import { Rig } from './rig.js';
import { criarManequim } from './manequim.js';
import { exercicios } from './exercicios/indice.js';

const $ = (id) => document.getElementById(id);

// Parâmetros opcionais da URL, úteis para embutir em um app:
//   ?t=0.4   começa nesse ponto da repetição (0 a 1)
//   ?pausa=1 começa pausado
//   ?vista=lado  ângulo inicial da câmera
//   ?ui=0    esconde o painel de texto, deixando só a animação e os controles
//   ?tema=dark ou ?tema=light  força o tema escuro ou claro
const params = new URLSearchParams(location.search);

const estado = {
  exercicio: null,
  montagem: null,
  t: THREE.MathUtils.clamp(Number(params.get('t')) || 0, 0, 0.999),
  tocando: params.get('pausa') !== '1' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  velocidade: 1,
  arrastando: false,
};

if (params.get('ui') === '0') document.body.classList.add('sem-painel');
if (['dark', 'light'].includes(params.get('tema'))) document.documentElement.dataset.theme = params.get('tema');

let palco3d;
let rig;

function texto(tag, conteudo, classe) {
  const el = document.createElement(tag);
  el.textContent = conteudo;
  if (classe) el.className = classe;
  return el;
}

function avisar(mensagem) {
  const aviso = $('aviso');
  aviso.textContent = mensagem;
  aviso.hidden = !mensagem;
}

function irParaExercicio(id) {
  if (location.hash.slice(1) === id) escolher(id);
  else location.hash = id;
}

/** Seletor de exercícios, agrupado por grupo muscular. */
function montarLista() {
  const seletor = $('exercicio');
  seletor.replaceChildren();
  const grupos = new Map();
  for (const ex of exercicios) {
    if (!grupos.has(ex.grupo)) {
      const grupo = document.createElement('optgroup');
      grupo.label = ex.grupo;
      grupos.set(ex.grupo, grupo);
      seletor.append(grupo);
    }
    const opcao = texto('option', ex.nome);
    opcao.value = ex.id;
    grupos.get(ex.grupo).append(opcao);
  }
  seletor.addEventListener('change', () => irParaExercicio(seletor.value));

  const vizinho = (passo) => {
    const i = exercicios.indexOf(estado.exercicio);
    irParaExercicio(exercicios[(i + passo + exercicios.length) % exercicios.length].id);
  };
  $('anterior').addEventListener('click', () => vizinho(-1));
  $('proximo').addEventListener('click', () => vizinho(1));
}

function escolher(id) {
  const ex = exercicios.find((e) => e.id === id) ?? exercicios[0];
  if (estado.montagem) {
    palco3d.cena.remove(estado.montagem.grupo);
    estado.montagem.grupo.traverse((o) => o.geometry?.dispose());
  }
  estado.exercicio = ex;
  estado.montagem = ex.montar(rig);
  palco3d.cena.add(estado.montagem.grupo);

  $('nome').textContent = ex.nome;
  $('grupo').textContent = ex.grupo;

  const musculos = $('musculos');
  musculos.replaceChildren(
    ...ex.musculos.primarios.map((m) => texto('li', m, 'chip principal')),
    ...ex.musculos.secundarios.map((m) => texto('li', m, 'chip')),
  );
  $('passos').replaceChildren(...ex.passos.map((p) => texto('li', p)));
  $('atencao').replaceChildren(...ex.atencao.map((p) => texto('li', p)));

  // marcas das fases na linha do tempo
  const marcas = $('marcas');
  marcas.replaceChildren(
    ...ex.ciclo.fases.map((f) => {
      const marca = texto('span', '', `marca ${f.id}`);
      marca.style.left = `${f.inicio * 100}%`;
      marca.style.width = `${(f.fim - f.inicio) * 100}%`;
      marca.title = f.nome;
      return marca;
    }),
  );

  const vistas = $('vistas');
  vistas.replaceChildren(
    ...ex.vistas.map((vista) => {
      const botao = texto('button', vista.nome);
      botao.type = 'button';
      botao.dataset.vista = vista.id;
      botao.addEventListener('click', () => mudarVista(vista.id));
      return botao;
    }),
  );

  $('exercicio').value = ex.id;
  $('posicao').textContent = `${exercicios.indexOf(ex) + 1} de ${exercicios.length}`;

  const inicial = ex.vistas.find((x) => x.id === params.get('vista')) ?? ex.vistas[0];
  mudarVista(inicial.id, false);
  if (params.get('cam')) {
    // câmera livre: ?cam=x,y,z&alvo=x,y,z
    const numeros = (texto) => texto.split(',').map(Number);
    palco3d.cameraLivre(numeros(params.get('cam')), numeros(params.get('alvo') ?? ex.alvo.join(',')));
  }
  atualizarPose();
}

function mudarVista(id, animar = true) {
  const ex = estado.exercicio;
  const vista = ex.vistas.find((x) => x.id === id) ?? ex.vistas[0];
  palco3d.irPara(vista.posicao, vista.alvo ?? ex.alvo, animar);
  for (const botao of $('vistas').children) {
    botao.setAttribute('aria-pressed', botao.dataset.vista === vista.id ? 'true' : 'false');
  }
}

function atualizarPose() {
  const ex = estado.exercicio;
  rig.reiniciar();
  ex.posar(rig, estado.t, estado.montagem);
  $('fase').textContent = ex.ciclo.fase(estado.t).nome;
  if (!estado.arrastando) $('tempo').value = String(Math.round(estado.t * 1000));
  $('tempo').style.setProperty('--progresso', `${estado.t * 100}%`);
}

function tocar(sim) {
  estado.tocando = sim;
  const botao = $('tocar');
  botao.setAttribute('aria-label', sim ? 'Pausar' : 'Reproduzir');
  botao.dataset.estado = sim ? 'tocando' : 'pausado';
}

function ligarControles() {
  $('tocar').addEventListener('click', () => tocar(!estado.tocando));

  const tempo = $('tempo');
  tempo.addEventListener('pointerdown', () => { estado.arrastando = true; });
  window.addEventListener('pointerup', () => { estado.arrastando = false; });
  tempo.addEventListener('input', () => {
    tocar(false);
    estado.t = Math.min(0.999, Number(tempo.value) / 1000);
    atualizarPose();
  });

  for (const botao of $('velocidades').children) {
    botao.addEventListener('click', () => {
      estado.velocidade = Number(botao.dataset.velocidade);
      for (const b of $('velocidades').children) b.setAttribute('aria-pressed', b === botao ? 'true' : 'false');
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      tocar(!estado.tocando);
    }
  });

  window.addEventListener('hashchange', () => escolher(location.hash.slice(1)));
}

/**
 * Opcional: troca o manequim por um personagem seu em GLB, com esqueleto no padrão
 * Mixamo e em pose T. Basta pôr no index.html: <meta name="avatar" content="caminho/do/arquivo.glb">
 */
async function carregarAvatarProprio() {
  const endereco = document.querySelector('meta[name="avatar"]')?.content;
  if (!endereco) return null;
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(endereco);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false; // a pose muda muito em relação à pose de repouso
    });
    return gltf.scene;
  } catch (erro) {
    console.error('Não foi possível carregar o avatar em', endereco, erro);
    return null; // segue com o manequim
  }
}

async function iniciar() {
  try {
    palco3d = criarCena($('palco'));
  } catch (erro) {
    console.error(erro);
    avisar('Este navegador não conseguiu iniciar o 3D (WebGL). Tente outro navegador ou atualize o atual.');
    return;
  }

  // Manequim neutro: corpo cinza-claro e articulações na cor de destaque do tema.
  const corpo = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, roughness: 0.6, metalness: 0.05 });
  const articulacao = new THREE.MeshStandardMaterial({ color: 0x0d7a8c, roughness: 0.45, metalness: 0.05 });
  materiaisDestaque.add(articulacao);
  const avatar = (await carregarAvatarProprio()) ?? criarManequim({ corpo, articulacao });
  palco3d.cena.add(avatar);
  palco3d.aplicarTema();
  rig = new Rig(avatar);

  montarLista();
  ligarControles();
  tocar(estado.tocando);
  escolher(location.hash.slice(1));
  avisar('');
  document.body.classList.add('pronto');

  const relogio = new THREE.Clock();
  palco3d.renderizador.setAnimationLoop(() => {
    const dt = Math.min(relogio.getDelta(), 0.1);
    if (estado.tocando) {
      estado.t = (estado.t + (dt * estado.velocidade) / estado.exercicio.ciclo.duracao) % 1;
      atualizarPose();
    }
    palco3d.desenhar(dt);
  });
}

iniciar();
