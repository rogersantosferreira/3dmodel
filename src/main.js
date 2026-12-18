// Liga a cena 3D, o modelo, os exercícios e os controles da página.

import * as THREE from 'three';
import { criarCena, materiaisDestaque } from './cena.js';
import { MODELOS, obterModelo } from './modelos.js';
import { exercicios } from './exercicios/indice.js';
import { criarVida, novaRepeticao, REPETICOES } from './vida.js';

const $ = (id) => document.getElementById(id);
const CHAVE_MODELO = 'exercicios3d.modelo';

// Parâmetros opcionais da URL, úteis para embutir em um app:
//   ?modelo=homem  modelo exibido: manequim, homem, mulher ou musculos
//   ?t=0.4   começa nesse ponto da repetição (0 a 1)
//   ?pausa=1 começa pausado
//   ?vista=lado  ângulo inicial da câmera
//   ?ui=0    esconde o painel de texto, deixando só a animação e os controles
//   ?tema=dark ou ?tema=light  força o tema escuro ou claro
const params = new URLSearchParams(location.search);

const estado = {
  exercicio: null,
  montagem: null,
  modelo: null, // id do modelo em cena
  t: THREE.MathUtils.clamp(Number(params.get('t')) || 0, 0, 0.999),
  tocando: params.get('pausa') !== '1' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  velocidade: 1,
  arrastando: false,
  vida: criarVida(), // respiração, cansaço e variação entre repetições; ver src/vida.js
  repeticoes: 0, // repetições completadas desde o início
};

if (params.get('ui') === '0') document.body.classList.add('sem-painel');
if (['dark', 'light'].includes(params.get('tema'))) document.documentElement.dataset.theme = params.get('tema');

let palco3d;
let rig;
let materiais; // usados pelo manequim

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

function lembrar(chave, valor) {
  try {
    if (valor === undefined) return localStorage.getItem(chave);
    localStorage.setItem(chave, valor);
  } catch {
    // armazenamento indisponível: a escolha só não fica guardada
  }
  return null;
}

// ---------- Exercício ----------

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

/** Monta os equipamentos do exercício atual para o modelo atual. */
function montarCena() {
  if (estado.montagem) {
    palco3d.cena.remove(estado.montagem.grupo);
    estado.montagem.grupo.traverse((o) => o.geometry?.dispose());
  }
  rig.reiniciar();
  rig.destacar?.(estado.exercicio.musculos); // no modelo muscular, pinta os músculos do exercício
  estado.montagem = estado.exercicio.montar(rig);
  palco3d.cena.add(estado.montagem.grupo);
  atualizarPose();
}

function escolher(id) {
  const ex = exercicios.find((e) => e.id === id) ?? exercicios[0];
  estado.exercicio = ex;
  estado.repeticoes = 0; // exercício novo, série nova
  novaRepeticao(estado.vida, 0);

  $('nome').textContent = ex.nome;
  $('grupo').textContent = ex.grupo;
  $('exercicio').value = ex.id;
  $('posicao').textContent = `${exercicios.indexOf(ex) + 1} de ${exercicios.length}`;

  $('musculos').replaceChildren(
    ...ex.musculos.primarios.map((m) => texto('li', m, 'chip principal')),
    ...ex.musculos.secundarios.map((m) => texto('li', m, 'chip')),
  );
  $('passos').replaceChildren(...ex.passos.map((p) => texto('li', p)));
  $('atencao').replaceChildren(...ex.atencao.map((p) => texto('li', p)));

  // marcas das fases na linha do tempo
  $('marcas').replaceChildren(
    ...ex.ciclo.fases.map((f) => {
      const marca = texto('span', '', `marca ${f.id}`);
      marca.style.left = `${f.inicio * 100}%`;
      marca.style.width = `${(f.fim - f.inicio) * 100}%`;
      marca.title = f.nome;
      return marca;
    }),
  );

  $('vistas').replaceChildren(
    ...ex.vistas.map((vista) => {
      const botao = texto('button', vista.nome);
      botao.type = 'button';
      botao.dataset.vista = vista.id;
      botao.addEventListener('click', () => mudarVista(vista.id));
      return botao;
    }),
  );

  montarCena();

  const inicial = ex.vistas.find((x) => x.id === params.get('vista')) ?? ex.vistas[0];
  mudarVista(inicial.id, false);
  if (params.get('cam')) {
    // câmera livre: ?cam=x,y,z&alvo=x,y,z
    const numeros = (lista) => lista.split(',').map(Number);
    palco3d.cameraLivre(numeros(params.get('cam')), numeros(params.get('alvo') ?? ex.alvo.join(',')));
  }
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
  const vida = estado.vida;
  vida.folego = ex.ciclo.folego(estado.t);
  vida.intensidade = ex.ciclo.intensidade(estado.t);
  rig.vida = vida;
  rig.reiniciar();
  ex.posar(rig, estado.t, estado.montagem);
  rig.finalizar();
  $('fase').textContent = ex.ciclo.fase(estado.t).nome;
  $('repeticao').textContent = `Rep. ${vida.rep + 1} de ${REPETICOES}`;
  if (!estado.arrastando) $('tempo').value = String(Math.round(estado.t * 1000));
  $('tempo').style.setProperty('--progresso', `${estado.t * 100}%`);
}

// ---------- Modelo ----------

function montarModelos() {
  $('modelos').replaceChildren(
    ...MODELOS.map((m) => {
      const botao = texto('button', m.nome);
      botao.type = 'button';
      botao.dataset.modelo = m.id;
      botao.setAttribute('aria-pressed', 'false');
      botao.addEventListener('click', () => trocarModelo(m.id));
      return botao;
    }),
  );
}

/** Troca o modelo em cena. Devolve false se ele não pôde ser carregado. */
async function trocarModelo(id) {
  if (id === estado.modelo) return true;
  const botoes = [...$('modelos').children];
  const nota = $('nota-modelo');
  const escolhido = MODELOS.find((m) => m.id === id);
  nota.textContent = escolhido?.arquivo ? `Carregando ${escolhido.nome.toLowerCase()}…` : '';
  for (const b of botoes) b.disabled = true;

  let novo;
  try {
    novo = await obterModelo(id, materiais);
  } catch (erro) {
    console.error(erro);
    nota.textContent =
      location.protocol === 'file:'
        ? 'Este modelo só carrega com a página em um servidor (npm start ou hospedada). Aberta direto do disco, ela mostra o manequim.'
        : 'Não foi possível carregar este modelo. Confira a conexão e tente de novo.';
    for (const b of botoes) b.disabled = false;
    return false;
  }

  if (rig) palco3d.cena.remove(rig.modelo);
  rig = novo;
  rig.reiniciar();
  palco3d.cena.add(rig.modelo);
  estado.modelo = id;
  document.body.classList.toggle('modelo-muscular', Boolean(rig.destacar));
  lembrar(CHAVE_MODELO, id);
  nota.textContent = '';
  for (const b of botoes) {
    b.disabled = false;
    b.setAttribute('aria-pressed', b.dataset.modelo === id ? 'true' : 'false');
  }
  if (estado.exercicio) montarCena();
  return true;
}

// ---------- Reprodução ----------

/** Avança a animação em `dt` segundos: tempo, repetição e pose. */
function avancar(dt) {
  const { ciclo } = estado.exercicio;
  const vida = estado.vida;
  const passo = dt * estado.velocidade;
  vida.tempo += passo;
  // com o cansaço, a fase de esforço fica mais lenta
  const lento = ciclo.fase(estado.t).id === ciclo.esforco ? 1 + 0.4 * vida.fadiga : 1;
  estado.t += passo / (ciclo.duracao * vida.ritmo * lento);
  if (estado.t >= 1) {
    estado.t %= 1;
    novaRepeticao(vida, ++estado.repeticoes);
  }
  atualizarPose();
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
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      tocar(!estado.tocando);
    }
  });

  window.addEventListener('hashchange', () => escolher(location.hash.slice(1)));
}

// Acesso para quem embute a página ou quer inspecionar pelo console do navegador.
window.visualizador = { estado, modelos: MODELOS, exercicios, trocarModelo, avancar, rig: () => rig };

async function iniciar() {
  try {
    palco3d = criarCena($('palco'));
  } catch (erro) {
    console.error(erro);
    avisar('Este navegador não conseguiu iniciar o 3D (WebGL). Tente outro navegador ou atualize o atual.');
    return;
  }

  // Manequim neutro: corpo cinza-claro e articulações na cor de destaque do tema.
  materiais = {
    corpo: new THREE.MeshStandardMaterial({ color: 0xd5dbe2, roughness: 0.6, metalness: 0.05 }),
    articulacao: new THREE.MeshStandardMaterial({ color: 0x0d7a8c, roughness: 0.45, metalness: 0.05 }),
  };
  materiaisDestaque.add(materiais.articulacao);
  palco3d.aplicarTema();

  montarLista();
  montarModelos();
  ligarControles();
  tocar(estado.tocando);

  // Modelo inicial: o da URL, depois o último escolhido, depois o manequim (que não precisa de download).
  const pedido = [params.get('modelo'), lembrar(CHAVE_MODELO)].find((id) => MODELOS.some((m) => m.id === id));
  if (!pedido) {
    await trocarModelo('manequim');
  } else if (!(await trocarModelo(pedido))) {
    const motivo = $('nota-modelo').textContent; // mantém na tela por que o modelo pedido não veio
    await trocarModelo('manequim');
    $('nota-modelo').textContent = motivo;
  }

  escolher(location.hash.slice(1));
  avisar('');
  document.body.classList.add('pronto');

  const relogio = new THREE.Clock();
  palco3d.renderizador.setAnimationLoop(() => {
    const dt = Math.min(relogio.getDelta(), 0.1);
    if (estado.tocando) avancar(dt);
    palco3d.desenhar(dt);
  });
}

iniciar();
