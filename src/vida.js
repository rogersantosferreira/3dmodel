// "Vida" da animação: o que faz o movimento parecer de uma pessoa, e não de uma máquina.
//
// Uma máquina repete o mesmo trajeto, na mesma velocidade, para sempre. Uma pessoa
// respira, oscila um pouco, treme no ponto difícil, sobe um lado da barra antes do
// outro, cansa ao longo da série e nunca faz duas repetições iguais.
//
// O estado da série fica em um objeto simples, guardado em `rig.vida`:
//   tempo        segundos de animação reproduzida
//   rep          número da repetição dentro da série (0 a REPETICOES - 1)
//   fadiga       0 no começo da série, 1 na última repetição
//   amplitude    quanto do movimento completo esta repetição alcança (perto de 1)
//   ritmo        duração relativa desta repetição (perto de 1)
//   folego       ar nos pulmões agora (0 a 1)
//   intensidade  esforço agora (0 a 1)
//   parada       true quando a animação não deve oscilar (testes, quadro parado de referência)

import * as THREE from 'three';

export const REPETICOES = 8; // repetições por série; depois da última, começa outra série

const PARADA = Object.freeze({ tempo: 0, rep: 0, fadiga: 0, amplitude: 1, ritmo: 1, folego: 0.5, intensidade: 0, parada: true });

/** Estado da série de um rig; neutro (sem oscilações) se ninguém definiu um. */
export const vidaDe = (rig) => rig.vida ?? PARADA;

export function criarVida() {
  return { tempo: 0, rep: 0, fadiga: 0, amplitude: 1, ritmo: 1, folego: 0.5, intensidade: 0, parada: false };
}

/** Número entre 0 e 1 que depende só de n: o mesmo n dá sempre o mesmo resultado. */
function sorteio(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Prepara a repetição de número `total` (contado desde o início da reprodução). */
export function novaRepeticao(vida, total) {
  vida.rep = total % REPETICOES;
  vida.fadiga = vida.rep / (REPETICOES - 1);
  // cada repetição sai um pouco diferente; as últimas, mais curtas e mais lentas
  vida.amplitude = 1 - 0.022 * sorteio(total * 3 + 1) - 0.02 * vida.fadiga * sorteio(total * 3 + 2);
  vida.ritmo = 1 + 0.07 * (sorteio(total * 3 + 3) - 0.5) + 0.12 * vida.fadiga;
}

/** Oscilação suave e irregular entre -1 e 1; `semente` separa uma oscilação da outra. */
export function ruido(tempo, semente) {
  return (
    Math.sin(tempo + semente * 12.9898) +
    0.6 * Math.sin(tempo * 2.31 + semente * 78.233) +
    0.8 * Math.sin(tempo * 0.47 + semente * 37.719)
  ) / 2.4;
}

/** Oscilação do rig na frequência dada (ciclos por segundo, aproximadamente); zero se a vida está parada. */
export function oscila(rig, frequencia, semente) {
  const v = vidaDe(rig);
  return v.parada ? 0 : ruido(v.tempo * frequencia * 2 * Math.PI, semente);
}

/** Quanta força aparece no corpo agora (0 a 1): tremor e tensão crescem com esforço e cansaço. */
export function tensao(rig) {
  const v = vidaDe(rig);
  return v.parada ? 0 : Math.min(1, v.intensidade * (0.45 + 0.75 * v.fadiga));
}

// ---------- Rosto (modelos com ossos faciais) ----------

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/**
 * Dá vida ao rosto: piscar, olhar que se mexe e a expressão de quem faz força.
 * @returns {((rig) => void) | null} função para chamar depois de cada pose, ou null se o
 *   modelo não tem ossos de rosto
 */
export function criarRosto(rig) {
  const osso = (nome) => rig.ossos.get(nome);
  const palpebras = ['L', 'R'].map((l) => ({ cima: osso(`Bip01_${l}EyeBlinkTop`), baixo: osso(`Bip01_${l}EyeBlinkBottom`) }));
  if (!palpebras.every((p) => p.cima && p.baixo)) return null;

  // "Um metro para baixo" no espaço de cada osso do rosto, medido em repouso.
  const paraBaixo = (o) => {
    const r = rig.repouso.get(o);
    const pai = o.parent;
    return pai.worldToLocal(r.posMundo.clone().add(new THREE.Vector3(0, -1, 0))).sub(pai.worldToLocal(r.posMundo.clone()));
  };
  const moveis = new Map();
  const descer = (o, metros) => {
    if (!o) return;
    if (!moveis.has(o)) moveis.set(o, paraBaixo(o));
    o.position.addScaledVector(moveis.get(o), metros);
  };

  const sobrancelhas = ['LInnerEyebrow', 'RInnerEyebrow', 'MMiddleEyebrow'].map((n) => osso(`Bip01_${n}`)).filter(Boolean);
  const olhos = ['L', 'R'].map((l) => `Bip01_${l}Eye`).filter((n) => osso(n));
  const mandibula = osso('Bip01_MJaw') ? 'Bip01_MJaw' : null;

  let proximaPiscada = 1.5;
  let inicioDaPiscada = -1;
  const frente = new THREE.Vector3();

  return () => {
    const v = vidaDe(rig);
    const forca = tensao(rig);

    // piscar: fecha rápido, abre mais devagar; de vez em quando, duas seguidas
    let fechado = 0;
    if (!v.parada) {
      if (inicioDaPiscada < 0 && v.tempo >= proximaPiscada) inicioDaPiscada = v.tempo;
      if (inicioDaPiscada >= 0) {
        const x = (v.tempo - inicioDaPiscada) / 0.2;
        if (x >= 1 || x < 0) {
          inicioDaPiscada = -1;
          proximaPiscada = v.tempo + (sorteio(v.tempo) < 0.18 ? 0.25 : 1.8 + 3.6 * sorteio(v.tempo + 7));
        } else {
          fechado = x < 0.32 ? x / 0.32 : 1 - (x - 0.32) / 0.68;
        }
      }
    }
    // no esforço os olhos apertam um pouco
    const palpebra = Math.min(1, fechado + 0.22 * forca);
    for (const p of palpebras) {
      descer(p.cima, 0.0095 * palpebra);
      descer(p.baixo, -0.0016 * palpebra);
    }
    for (const s of sobrancelhas) descer(s, 0.0026 * forca);

    // boca entreaberta ao soltar o ar com força
    if (mandibula) rig.girar(mandibula, X, 0.045 * forca * (1 - v.folego * 0.5));

    // olhar: compensa a inclinação da cabeça para continuar mirando à frente, com pequenos desvios
    const cabeca = osso('Head');
    if (cabeca && olhos.length) {
      cabeca.updateWorldMatrix(true, false);
      frente.set(0, 0, 1).applyQuaternion(rig.rotacaoDoOsso('Head'));
      const inclinada = Math.abs(frente.y) < 0.75 ? Math.asin(-frente.y) : 0; // de pé; deitado não compensa
      const sobe = -THREE.MathUtils.clamp(inclinada * 0.6, -0.3, 0.3) + 0.03 * oscila(rig, 0.23, 41);
      const lado = 0.05 * oscila(rig, 0.19, 42);
      for (const nome of olhos) {
        rig.girar(nome, Y, lado);
        rig.girar(nome, X, sobe);
      }
    }
  };
}
