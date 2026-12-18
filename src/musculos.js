// Modelo muscular: veste o manequim fino com músculos e destaca em vermelho os que
// cada exercício trabalha.
//
// Cada músculo é um conjunto de feixes de fibras. Um feixe nasce em um ponto preso a
// um osso (origem), pode contornar pontos intermediários e termina em outro osso
// (inserção). A cada quadro os feixes são redesenhados entre esses pontos: quando a
// articulação fecha, o feixe encurta e engrossa, como um músculo contraindo.
//
// Os pontos são dados para o lado esquerdo, em metros, com o manequim em repouso
// (pose em T, de pé na origem, olhando para +Z). O lado direito é espelhado.

import * as THREE from 'three';

const P = (osso, x, y, z) => ({ osso, x, y, z });

// Eixos de referência: o lado "de fora" de cada feixe aponta para longe do eixo do seu segmento.
const EIXOS = {
  tronco: [P('Hips', 0, 0.95, 0), P('Spine2', 0, 1.45, 0)],
  pescoco: [P('Spine2', 0, 1.44, 0), P('Head', 0, 1.64, 0)],
  braco: [P('LeftArm', 0.19, 1.425, 0), P('LeftForeArm', 0.49, 1.425, 0)],
  antebraco: [P('LeftForeArm', 0.49, 1.425, 0), P('LeftHand', 0.75, 1.425, 0)],
  quadril: [P('Hips', 0.04, 1.06, 0), P('LeftUpLeg', 0.095, 0.86, 0)],
  coxa: [P('LeftUpLeg', 0.095, 0.93, 0), P('LeftLeg', 0.095, 0.5, 0)],
  canela: [P('LeftLeg', 0.095, 0.5, 0), P('LeftFoot', 0.095, 0.08, 0)],
};

/**
 * Catálogo. Cada parte de um músculo:
 *   de / ate: ponto único [P] ou linha [P, P] ao longo da qual os feixes se distribuem
 *   via: lista de pontos ou linhas intermediárias, na ordem do trajeto
 *   fios: quantos feixes; largura e espessura do ventre, em metros
 *   pontas: quanto as extremidades afinam (0 = tendão fino, 1 = não afina)
 * `profundo` marca músculos cobertos por outros: quando destacados, aparecem através deles.
 */
export const MUSCULOS = [
  // ---------- Peito ----------
  {
    id: 'peitoral', nome: 'Peitoral maior', eixo: 'tronco',
    partes: [
      { // porção clavicular
        de: [P('LeftShoulder', 0.04, 1.447, 0.086), P('LeftShoulder', 0.108, 1.453, 0.07)],
        via: [[P('Spine2', 0.11, 1.43, 0.11), P('Spine2', 0.158, 1.436, 0.095)]],
        ate: [P('LeftArm', 0.27, 1.441, 0.032), P('LeftArm', 0.276, 1.438, 0.034)],
        fios: 2, largura: 0.036, espessura: 0.018, pontas: 0.4,
      },
      { // porção esternal
        de: [P('Spine2', 0.012, 1.412, 0.1), P('Spine2', 0.014, 1.228, 0.104)],
        via: [
          [P('Spine2', 0.095, 1.398, 0.122), P('Spine2', 0.112, 1.262, 0.116)],
          [P('Spine2', 0.17, 1.41, 0.088), P('Spine2', 0.172, 1.335, 0.078)],
        ],
        ate: [P('LeftArm', 0.273, 1.432, 0.036), P('LeftArm', 0.262, 1.414, 0.04)],
        fios: 6, largura: 0.04, espessura: 0.024, pontas: 0.4,
      },
    ],
  },
  {
    id: 'serratil', nome: 'Serrátil anterior', eixo: 'tronco',
    partes: [0, 1, 2].map((i) => ({
      de: [P('Spine1', 0.118 + i * 0.009, 1.3 - i * 0.036, 0.094 - i * 0.008)],
      ate: [P('Spine2', 0.168 + i * 0.002, 1.336 - i * 0.04, 0.02 - i * 0.012)],
      fios: 1, largura: 0.026, espessura: 0.014, pontas: 0.45,
    })),
  },

  // ---------- Ombros ----------
  {
    id: 'deltoide-anterior', nome: 'Deltoide anterior', eixo: 'braco',
    partes: [{
      de: [P('LeftShoulder', 0.112, 1.458, 0.056), P('LeftShoulder', 0.163, 1.463, 0.036)],
      via: [[P('LeftArm', 0.202, 1.464, 0.06), P('LeftArm', 0.224, 1.48, 0.042)]],
      ate: [P('LeftArm', 0.33, 1.451, 0.022), P('LeftArm', 0.336, 1.453, 0.012)],
      fios: 3, largura: 0.034, espessura: 0.026, pontas: 0.35,
    }],
  },
  {
    id: 'deltoide-medio', nome: 'Deltoide médio', eixo: 'braco',
    partes: [{
      de: [P('LeftShoulder', 0.168, 1.471, 0.024), P('LeftShoulder', 0.172, 1.471, -0.024)],
      via: [[P('LeftArm', 0.23, 1.494, 0.022), P('LeftArm', 0.23, 1.494, -0.022)]],
      ate: [P('LeftArm', 0.342, 1.456, 0.007), P('LeftArm', 0.342, 1.456, -0.007)],
      fios: 3, largura: 0.034, espessura: 0.028, pontas: 0.35,
    }],
  },
  {
    id: 'deltoide-posterior', nome: 'Deltoide posterior', eixo: 'braco',
    partes: [{
      de: [P('LeftShoulder', 0.16, 1.462, -0.04), P('LeftShoulder', 0.106, 1.446, -0.082)],
      via: [[P('LeftArm', 0.225, 1.478, -0.046), P('LeftArm', 0.204, 1.456, -0.068)]],
      ate: [P('LeftArm', 0.336, 1.453, -0.012), P('LeftArm', 0.33, 1.451, -0.022)],
      fios: 3, largura: 0.034, espessura: 0.026, pontas: 0.35,
    }],
  },

  // ---------- Costas ----------
  {
    id: 'trapezio-superior', nome: 'Trapézio superior', eixo: 'pescoco',
    partes: [{
      de: [P('Neck', 0.014, 1.588, -0.046), P('Neck', 0.014, 1.492, -0.072)],
      via: [[P('Spine2', 0.064, 1.532, -0.04), P('Spine2', 0.076, 1.478, -0.078)]],
      ate: [P('LeftShoulder', 0.168, 1.47, -0.012), P('LeftShoulder', 0.13, 1.46, -0.046)],
      fios: 4, largura: 0.034, espessura: 0.016, pontas: 0.5,
    }],
  },
  {
    id: 'trapezio-medio', nome: 'Trapézio médio', eixo: 'tronco',
    partes: [{
      de: [P('Spine2', 0.012, 1.476, -0.084), P('Spine2', 0.012, 1.404, -0.1)],
      via: [[P('Spine2', 0.08, 1.462, -0.088), P('Spine2', 0.07, 1.414, -0.106)]],
      ate: [P('LeftShoulder', 0.166, 1.46, -0.046), P('LeftShoulder', 0.126, 1.442, -0.082)],
      fios: 3, largura: 0.034, espessura: 0.014, pontas: 0.55,
    }],
  },
  {
    id: 'trapezio-inferior', nome: 'Trapézio inferior', eixo: 'tronco',
    partes: [{
      de: [P('Spine1', 0.012, 1.386, -0.102), P('Spine1', 0.012, 1.214, -0.1)],
      via: [[P('Spine2', 0.056, 1.392, -0.11), P('Spine2', 0.05, 1.3, -0.11)]],
      ate: [P('LeftShoulder', 0.112, 1.436, -0.094), P('LeftShoulder', 0.096, 1.42, -0.1)],
      fios: 4, largura: 0.032, espessura: 0.013, pontas: 0.5,
    }],
  },
  {
    id: 'romboides', nome: 'Romboides', eixo: 'tronco', profundo: true,
    partes: [{
      de: [P('Spine2', 0.014, 1.452, -0.086), P('Spine2', 0.014, 1.374, -0.092)],
      ate: [P('LeftShoulder', 0.092, 1.412, -0.094), P('LeftShoulder', 0.092, 1.334, -0.096)],
      fios: 3, largura: 0.034, espessura: 0.011, pontas: 0.7,
    }],
  },
  {
    id: 'supraespinhal', nome: 'Supraespinhal', eixo: 'tronco', profundo: true,
    partes: [{
      de: [P('LeftShoulder', 0.074, 1.469, -0.064), P('LeftShoulder', 0.104, 1.471, -0.058)],
      ate: [P('LeftArm', 0.2, 1.463, -0.006), P('LeftArm', 0.204, 1.463, 0.002)],
      fios: 2, largura: 0.024, espessura: 0.013, pontas: 0.45,
    }],
  },
  {
    id: 'infraespinhal', nome: 'Infraespinhal', eixo: 'tronco',
    partes: [{
      de: [P('LeftShoulder', 0.086, 1.41, -0.104), P('LeftShoulder', 0.096, 1.346, -0.104)],
      via: [[P('LeftShoulder', 0.15, 1.422, -0.096), P('LeftShoulder', 0.15, 1.386, -0.096)]],
      ate: [P('LeftArm', 0.205, 1.446, -0.04), P('LeftArm', 0.207, 1.438, -0.046)],
      fios: 3, largura: 0.032, espessura: 0.013, pontas: 0.5,
    }],
  },
  {
    id: 'redondo-maior', nome: 'Redondo maior', eixo: 'tronco',
    partes: [{
      de: [P('LeftShoulder', 0.1, 1.316, -0.1), P('LeftShoulder', 0.106, 1.294, -0.098)],
      via: [[P('LeftShoulder', 0.166, 1.362, -0.076), P('LeftShoulder', 0.168, 1.346, -0.07)]],
      ate: [P('LeftArm', 0.25, 1.406, -0.006), P('LeftArm', 0.256, 1.404, -0.002)],
      fios: 2, largura: 0.03, espessura: 0.018, pontas: 0.4,
    }],
  },
  {
    id: 'grande-dorsal', nome: 'Grande dorsal', eixo: 'tronco',
    partes: [{
      de: [P('Spine', 0.014, 1.282, -0.098), P('Spine', 0.022, 1.04, -0.09)],
      via: [
        [P('Spine1', 0.1, 1.272, -0.11), P('Spine1', 0.142, 1.12, -0.072)],
        [P('Spine2', 0.168, 1.342, -0.06), P('Spine2', 0.173, 1.272, -0.036)],
      ],
      ate: [P('LeftArm', 0.258, 1.409, -0.004), P('LeftArm', 0.268, 1.406, 0.004)],
      fios: 6, largura: 0.046, espessura: 0.016, pontas: 0.4,
    }],
  },
  {
    id: 'eretores', nome: 'Eretores da espinha', eixo: 'tronco',
    partes: [
      {
        de: [P('Hips', 0.028, 0.986, -0.092)],
        via: [[P('Spine', 0.03, 1.12, -0.094)], [P('Spine1', 0.032, 1.25, -0.099)], [P('Spine2', 0.03, 1.38, -0.096)]],
        ate: [P('Spine2', 0.025, 1.47, -0.078)],
        fios: 1, largura: 0.036, espessura: 0.022, pontas: 0.6,
      },
      {
        de: [P('Hips', 0.062, 1.0, -0.09)],
        via: [[P('Spine', 0.068, 1.12, -0.09)], [P('Spine1', 0.07, 1.25, -0.095)]],
        ate: [P('Spine2', 0.062, 1.37, -0.094)],
        fios: 1, largura: 0.036, espessura: 0.02, pontas: 0.6,
      },
    ],
  },

  // ---------- Braços ----------
  {
    id: 'biceps', nome: 'Bíceps braquial', eixo: 'braco',
    partes: [
      { // cabeça curta
        de: [P('LeftShoulder', 0.2, 1.432, 0.038)],
        via: [[P('LeftArm', 0.34, 1.412, 0.044)]],
        ate: [P('LeftForeArm', 0.528, 1.424, 0.02)],
        fios: 1, largura: 0.044, espessura: 0.044, pontas: 0.2,
      },
      { // cabeça longa
        de: [P('LeftShoulder', 0.203, 1.45, 0.026)],
        via: [[P('LeftArm', 0.34, 1.442, 0.044)]],
        ate: [P('LeftForeArm', 0.528, 1.428, 0.02)],
        fios: 1, largura: 0.044, espessura: 0.044, pontas: 0.2,
      },
    ],
  },
  {
    id: 'braquial', nome: 'Braquial', eixo: 'braco',
    partes: [
      { de: [P('LeftArm', 0.35, 1.458, 0.012)], via: [[P('LeftArm', 0.43, 1.462, 0.02)]], ate: [P('LeftForeArm', 0.52, 1.435, 0.012)], fios: 1, largura: 0.032, espessura: 0.03, pontas: 0.3 },
      { de: [P('LeftArm', 0.36, 1.392, 0.012)], via: [[P('LeftArm', 0.43, 1.388, 0.02)]], ate: [P('LeftForeArm', 0.52, 1.414, 0.014)], fios: 1, largura: 0.032, espessura: 0.03, pontas: 0.3 },
    ],
  },
  {
    id: 'triceps', nome: 'Tríceps braquial', eixo: 'braco',
    partes: [
      { de: [P('LeftShoulder', 0.195, 1.405, -0.04)], via: [[P('LeftArm', 0.32, 1.404, -0.048)]], ate: [P('LeftForeArm', 0.497, 1.424, -0.034)], fios: 1, largura: 0.046, espessura: 0.042, pontas: 0.22 }, // cabeça longa
      { de: [P('LeftArm', 0.25, 1.455, -0.026)], via: [[P('LeftArm', 0.35, 1.456, -0.04)]], ate: [P('LeftForeArm', 0.497, 1.432, -0.034)], fios: 1, largura: 0.044, espessura: 0.04, pontas: 0.22 }, // cabeça lateral
      { de: [P('LeftArm', 0.34, 1.396, -0.026)], via: [[P('LeftArm', 0.42, 1.398, -0.034)]], ate: [P('LeftForeArm', 0.497, 1.42, -0.032)], fios: 1, largura: 0.036, espessura: 0.032, pontas: 0.28 }, // cabeça medial
    ],
  },
  {
    id: 'anconeo', nome: 'Ancôneo', eixo: 'antebraco',
    partes: [{ de: [P('LeftArm', 0.485, 1.448, -0.03)], ate: [P('LeftForeArm', 0.548, 1.436, -0.032)], fios: 1, largura: 0.022, espessura: 0.014, pontas: 0.4 }],
  },
  {
    id: 'braquiorradial', nome: 'Braquiorradial', eixo: 'antebraco',
    partes: [{ de: [P('LeftArm', 0.43, 1.456, 0.006)], via: [[P('LeftForeArm', 0.55, 1.458, 0.022)]], ate: [P('LeftForeArm', 0.72, 1.44, 0.016)], fios: 1, largura: 0.038, espessura: 0.034, pontas: 0.18 }],
  },
  {
    id: 'flexores-antebraco', nome: 'Flexores do antebraço', eixo: 'antebraco',
    partes: [{
      de: [P('LeftArm', 0.482, 1.402, 0.01)],
      via: [[P('LeftForeArm', 0.575, 1.398, 0.026), P('LeftForeArm', 0.575, 1.394, -0.018)]],
      ate: [P('LeftForeArm', 0.73, 1.412, 0.012), P('LeftForeArm', 0.73, 1.41, -0.01)],
      fios: 3, largura: 0.032, espessura: 0.03, pontas: 0.18,
    }],
  },
  {
    id: 'extensores-antebraco', nome: 'Extensores do antebraço', eixo: 'antebraco',
    partes: [{
      de: [P('LeftArm', 0.488, 1.451, -0.012)],
      via: [[P('LeftForeArm', 0.585, 1.456, -0.002), P('LeftForeArm', 0.585, 1.446, -0.03)]],
      ate: [P('LeftForeArm', 0.73, 1.44, 0.002), P('LeftForeArm', 0.73, 1.436, -0.014)],
      fios: 3, largura: 0.03, espessura: 0.028, pontas: 0.18,
    }],
  },

  // ---------- Tronco e pescoço ----------
  {
    id: 'reto-abdominal', nome: 'Reto abdominal', eixo: 'tronco',
    partes: [
      { de: [P('Spine1', 0.034, 1.206, 0.1)], ate: [P('Spine1', 0.034, 1.164, 0.102)], fios: 1, largura: 0.054, espessura: 0.018, pontas: 0.8 },
      { de: [P('Spine1', 0.034, 1.157, 0.102)], ate: [P('Spine1', 0.034, 1.114, 0.103)], fios: 1, largura: 0.054, espessura: 0.018, pontas: 0.8 },
      { de: [P('Spine', 0.034, 1.107, 0.103)], ate: [P('Spine', 0.034, 1.062, 0.103)], fios: 1, largura: 0.054, espessura: 0.018, pontas: 0.8 },
      { de: [P('Spine', 0.032, 1.055, 0.103)], via: [[P('Hips', 0.03, 0.99, 0.1)]], ate: [P('Hips', 0.022, 0.93, 0.086)], fios: 1, largura: 0.05, espessura: 0.017, pontas: 0.65 },
    ],
  },
  {
    id: 'obliquos', nome: 'Oblíquos', eixo: 'tronco',
    partes: [{
      de: [P('Spine1', 0.134, 1.252, 0.072), P('Spine1', 0.164, 1.16, 0.0)],
      ate: [P('Hips', 0.076, 1.076, 0.098), P('Hips', 0.15, 1.066, 0.02)],
      fios: 5, largura: 0.034, espessura: 0.013, pontas: 0.65,
    }],
  },
  {
    id: 'esternocleidomastoideo', nome: 'Esternocleidomastóideo', eixo: 'pescoco',
    partes: [{ de: [P('Spine2', 0.018, 1.448, 0.07)], via: [[P('Neck', 0.05, 1.52, 0.03)]], ate: [P('Head', 0.07, 1.6, -0.012)], fios: 1, largura: 0.022, espessura: 0.015, pontas: 0.45 }],
  },

  // ---------- Quadril e pernas ----------
  {
    id: 'gluteo-maximo', nome: 'Glúteo máximo', eixo: 'quadril',
    partes: [{
      de: [P('Hips', 0.036, 1.066, -0.092), P('Hips', 0.02, 0.954, -0.098)],
      via: [[P('Hips', 0.116, 1.01, -0.116), P('Hips', 0.086, 0.904, -0.126)]],
      ate: [P('LeftUpLeg', 0.158, 0.876, -0.03), P('LeftUpLeg', 0.14, 0.79, -0.046)],
      fios: 5, largura: 0.04, espessura: 0.034, pontas: 0.5,
    }],
  },
  {
    id: 'gluteo-medio', nome: 'Glúteo médio', eixo: 'quadril',
    partes: [{
      de: [P('Hips', 0.096, 1.076, -0.07), P('Hips', 0.156, 1.066, 0.02)],
      ate: [P('LeftUpLeg', 0.172, 0.936, -0.012), P('LeftUpLeg', 0.172, 0.936, 0.012)],
      fios: 3, largura: 0.038, espessura: 0.022, pontas: 0.5,
    }],
  },
  {
    id: 'tensor-fascia-lata', nome: 'Tensor da fáscia lata', eixo: 'coxa',
    partes: [{ de: [P('Hips', 0.136, 1.046, 0.06)], ate: [P('LeftUpLeg', 0.166, 0.85, 0.03)], fios: 1, largura: 0.028, espessura: 0.018, pontas: 0.4 }],
  },
  {
    id: 'quadriceps', nome: 'Quadríceps', eixo: 'coxa',
    partes: [
      { de: [P('Hips', 0.105, 1.02, 0.068)], via: [[P('LeftUpLeg', 0.1, 0.74, 0.07)]], ate: [P('LeftLeg', 0.095, 0.536, 0.056)], fios: 1, largura: 0.07, espessura: 0.056, pontas: 0.22 }, // reto femoral
      { de: [P('LeftUpLeg', 0.15, 0.88, 0.01)], via: [[P('LeftUpLeg', 0.152, 0.7, 0.028)]], ate: [P('LeftLeg', 0.122, 0.536, 0.048)], fios: 1, largura: 0.078, espessura: 0.06, pontas: 0.26 }, // vasto lateral
      { de: [P('LeftUpLeg', 0.066, 0.8, 0.036)], via: [[P('LeftUpLeg', 0.052, 0.63, 0.046)]], ate: [P('LeftLeg', 0.076, 0.53, 0.05)], fios: 1, largura: 0.066, espessura: 0.056, pontas: 0.26 }, // vasto medial
    ],
  },
  {
    id: 'sartorio', nome: 'Sartório', eixo: 'coxa',
    partes: [{ de: [P('Hips', 0.116, 1.036, 0.068)], via: [[P('LeftUpLeg', 0.07, 0.82, 0.088)], [P('LeftUpLeg', 0.04, 0.6, 0.03)]], ate: [P('LeftLeg', 0.06, 0.46, 0.018)], fios: 1, largura: 0.022, espessura: 0.013, pontas: 0.65 }],
  },
  {
    id: 'adutores', nome: 'Adutores', eixo: 'coxa',
    partes: [{
      de: [P('Hips', 0.022, 0.918, 0.04), P('Hips', 0.03, 0.9, -0.03)],
      via: [[P('LeftUpLeg', 0.044, 0.82, 0.022), P('LeftUpLeg', 0.048, 0.7, -0.018)]],
      ate: [P('LeftUpLeg', 0.07, 0.76, 0.005), P('LeftUpLeg', 0.078, 0.56, 0.0)],
      fios: 4, largura: 0.05, espessura: 0.046, pontas: 0.32,
    }],
  },
  {
    id: 'posteriores-coxa', nome: 'Posteriores da coxa', eixo: 'coxa',
    partes: [
      { de: [P('Hips', 0.085, 0.905, -0.07)], via: [[P('LeftUpLeg', 0.128, 0.7, -0.058)]], ate: [P('LeftLeg', 0.138, 0.475, -0.028)], fios: 1, largura: 0.062, espessura: 0.054, pontas: 0.22 }, // bíceps femoral
      { de: [P('Hips', 0.07, 0.905, -0.074)], via: [[P('LeftUpLeg', 0.088, 0.7, -0.066)]], ate: [P('LeftLeg', 0.07, 0.455, -0.03)], fios: 1, largura: 0.056, espessura: 0.05, pontas: 0.2 }, // semitendíneo
      { de: [P('Hips', 0.06, 0.9, -0.066)], via: [[P('LeftUpLeg', 0.052, 0.68, -0.05)]], ate: [P('LeftLeg', 0.058, 0.47, -0.024)], fios: 1, largura: 0.056, espessura: 0.05, pontas: 0.22 }, // semimembranoso
    ],
  },
  {
    id: 'gastrocnemio', nome: 'Gastrocnêmio', eixo: 'canela',
    partes: [
      { de: [P('LeftUpLeg', 0.075, 0.515, -0.036)], via: [[P('LeftLeg', 0.07, 0.385, -0.056)], [P('LeftLeg', 0.09, 0.2, -0.04)]], ate: [P('LeftFoot', 0.095, 0.085, -0.048)], fios: 1, largura: 0.062, espessura: 0.052, pontas: 0.14 }, // cabeça medial
      { de: [P('LeftUpLeg', 0.115, 0.515, -0.036)], via: [[P('LeftLeg', 0.124, 0.395, -0.052)], [P('LeftLeg', 0.1, 0.2, -0.04)]], ate: [P('LeftFoot', 0.095, 0.085, -0.048)], fios: 1, largura: 0.058, espessura: 0.048, pontas: 0.14 }, // cabeça lateral
    ],
  },
  {
    id: 'soleo', nome: 'Sóleo', eixo: 'canela',
    partes: [{ de: [P('LeftLeg', 0.1, 0.43, -0.03)], via: [[P('LeftLeg', 0.096, 0.28, -0.042)]], ate: [P('LeftFoot', 0.095, 0.09, -0.046)], fios: 1, largura: 0.078, espessura: 0.04, pontas: 0.28 }],
  },
  {
    id: 'tibial-anterior', nome: 'Tibial anterior', eixo: 'canela',
    partes: [{ de: [P('LeftLeg', 0.116, 0.455, 0.026)], via: [[P('LeftLeg', 0.114, 0.3, 0.034)]], ate: [P('LeftFoot', 0.082, 0.075, 0.038)], fios: 1, largura: 0.042, espessura: 0.034, pontas: 0.18 }],
  },
  {
    id: 'fibulares', nome: 'Fibulares', eixo: 'canela',
    partes: [{ de: [P('LeftLeg', 0.136, 0.45, 0.0)], via: [[P('LeftLeg', 0.138, 0.28, -0.006)]], ate: [P('LeftFoot', 0.13, 0.07, -0.03)], fios: 1, largura: 0.034, espessura: 0.028, pontas: 0.18 }],
  },
];

// Nomes usados nas fichas dos exercícios -> músculos do catálogo.
const APELIDOS = {
  'triceps': ['triceps'],
  'biceps': ['biceps'],
  'trapezio': ['trapezio-superior', 'trapezio-medio', 'trapezio-inferior'],
  'antebracos': ['flexores-antebraco', 'extensores-antebraco', 'braquiorradial'],
  'abdomen': ['reto-abdominal', 'obliquos'],
};
const semAcento = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const POR_NOME = new Map(MUSCULOS.map((m) => [semAcento(m.nome), [m.id]]));

/** Converte o nome de um músculo, como aparece na ficha do exercício, em ids do catálogo. */
export function idsDoMusculo(nome) {
  const chave = semAcento(nome);
  return APELIDOS[chave] ?? POR_NOME.get(chave) ?? [];
}

const ANEIS = 10; // divisões ao longo de cada feixe
const VOLTA = 8; // vértices em cada anel
const POR_FIO = (ANEIS + 1) * VOLTA;

function espelhar(ponto) {
  return { osso: ponto.osso.replace(/^Left/, 'Right'), x: -ponto.x, y: ponto.y, z: ponto.z };
}

/** Ponto i de n distribuído ao longo de uma linha [A, B], ou o ponto único [A]. */
function naLinha(linha, i, n) {
  if (linha.length === 1) return linha[0];
  const f = n === 1 ? 0.5 : i / (n - 1);
  const [a, b] = linha;
  return { osso: a.osso, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
}

/**
 * Cria os músculos sobre um rig em repouso e os acrescenta ao modelo.
 * @param {import('./rig.js').Rig} rig
 * @returns {{atualizar: () => void, destacar: (musculos: {primarios: string[], secundarios: string[]}) => void}}
 */
export function criarMusculos(rig) {
  const modelo = rig.modelo;
  modelo.updateMatrixWorld(true);

  const materiais = {
    neutro: new THREE.MeshStandardMaterial({ color: 0xcdbfb4, roughness: 0.58, metalness: 0, vertexColors: true }),
    primario: new THREE.MeshStandardMaterial({
      color: 0xff1f33, emissive: 0x7a0010, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0,
      vertexColors: true, transparent: true, opacity: 0.84,
    }),
    secundario: new THREE.MeshStandardMaterial({
      color: 0xff7f8a, emissive: 0x5a0a12, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0,
      vertexColors: true, transparent: true, opacity: 0.52,
    }),
  };
  // Versões que aparecem através dos músculos de cima, para os músculos profundos.
  materiais.primarioProfundo = materiais.primario.clone();
  materiais.secundarioProfundo = materiais.secundario.clone();
  for (const m of [materiais.primarioProfundo, materiais.secundarioProfundo]) {
    m.depthTest = false;
    m.opacity *= 0.7;
  }

  /** Prende um ponto (dado em coordenadas de repouso) ao seu osso. */
  const prender = (ponto) => {
    const osso = rig.osso(ponto.osso);
    return { osso, local: osso.worldToLocal(new THREE.Vector3(ponto.x, ponto.y, ponto.z)) };
  };

  const eixos = new Map(); // "nome|lado" -> { a, b, pa, pb }
  const eixoDe = (nome, lado) => {
    const chave = `${nome}|${lado}`;
    if (!eixos.has(chave)) {
      const [a, b] = EIXOS[nome].map((p) => prender(lado > 0 ? p : espelhar(p)));
      eixos.set(chave, { a, b, pa: new THREE.Vector3(), pb: new THREE.Vector3() });
    }
    return eixos.get(chave);
  };

  const malhas = [];
  for (const musculo of MUSCULOS) {
    for (const lado of [1, -1]) {
      const fios = [];
      for (const parte of musculo.partes) {
        for (let i = 0; i < parte.fios; i++) {
          const trajeto = [parte.de, ...(parte.via ?? []), parte.ate].map((linha) => naLinha(linha, i, parte.fios));
          fios.push({
            pontos: trajeto.map((p) => prender(lado > 0 ? p : espelhar(p))),
            eixo: eixoDe(parte.eixo ?? musculo.eixo, lado),
            largura: parte.largura / 2,
            espessura: parte.espessura / 2,
            pontas: parte.pontas ?? 0.3,
            repouso: 0, // comprimento em repouso, medido na primeira atualização
          });
        }
      }

      const total = fios.length * POR_FIO;
      const geometria = new THREE.BufferGeometry();
      const posicoes = new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const normais = new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const cores = new Float32Array(total * 3);
      const indices = [];
      fios.forEach((fio, f) => {
        const base = f * POR_FIO;
        const tom = f % 2 ? 0.88 : 0.97; // feixes vizinhos em tons alternados marcam a direção das fibras
        for (let r = 0; r <= ANEIS; r++) {
          // extremidades mais claras, como tendões
          const ventre = Math.sin((Math.PI * r) / ANEIS);
          const claro = tom + (1 - tom) * (1 - ventre) * (1 - fio.pontas);
          for (let k = 0; k < VOLTA; k++) cores.fill(claro, (base + r * VOLTA + k) * 3, (base + r * VOLTA + k) * 3 + 3);
          if (r === ANEIS) continue;
          for (let k = 0; k < VOLTA; k++) {
            const a = base + r * VOLTA + k;
            const b = base + r * VOLTA + ((k + 1) % VOLTA);
            indices.push(a, a + VOLTA, b, b, a + VOLTA, b + VOLTA);
          }
        }
      });
      geometria.setAttribute('position', posicoes);
      geometria.setAttribute('normal', normais);
      geometria.setAttribute('color', new THREE.BufferAttribute(cores, 3));
      geometria.setIndex(indices);

      const malha = new THREE.Mesh(geometria, materiais.neutro);
      malha.name = `${musculo.id}${lado > 0 ? '-esq' : '-dir'}`;
      malha.castShadow = true;
      malha.receiveShadow = true;
      malha.frustumCulled = false; // a geometria muda a cada quadro
      modelo.add(malha);
      malhas.push({ malha, musculo, fios, posicoes, normais });
    }
  }

  // ---------- Atualização a cada pose ----------
  const paraModelo = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  const MAX = 8;
  const cx = new Float64Array(MAX), cy = new Float64Array(MAX), cz = new Float64Array(MAX), acumulado = new Float64Array(MAX);
  const ax = new Float64Array(ANEIS + 1), ay = new Float64Array(ANEIS + 1), az = new Float64Array(ANEIS + 1);

  /** Catmull-Rom entre p1 e p2. */
  const curva = (p0, p1, p2, p3, u) =>
    0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);

  function atualizar() {
    modelo.updateMatrixWorld(true);
    paraModelo.copy(modelo.matrixWorld).invert();
    const noModelo = (preso, destino) => destino.copy(preso.local).applyMatrix4(preso.osso.matrixWorld).applyMatrix4(paraModelo);
    for (const e of eixos.values()) {
      noModelo(e.a, e.pa);
      noModelo(e.b, e.pb);
    }

    for (const { fios, posicoes, normais } of malhas) {
      const pos = posicoes.array;
      const nor = normais.array;
      let o = 0;
      for (const fio of fios) {
        // pontos de controle e comprimento do trajeto
        const n = fio.pontos.length;
        let comprimento = 0;
        for (let i = 0; i < n; i++) {
          noModelo(fio.pontos[i], tmp);
          cx[i] = tmp.x; cy[i] = tmp.y; cz[i] = tmp.z;
          if (i > 0) comprimento += Math.hypot(cx[i] - cx[i - 1], cy[i] - cy[i - 1], cz[i] - cz[i - 1]);
          acumulado[i] = comprimento;
        }
        if (fio.repouso === 0) fio.repouso = comprimento;
        // mais curto que em repouso = contraído = mais grosso (volume aproximadamente constante)
        const contracao = Math.min(1.45, Math.max(0.8, Math.sqrt(fio.repouso / Math.max(comprimento, 1e-6))));

        // centros dos anéis, igualmente espaçados ao longo do trajeto
        let j = 0;
        for (let r = 0; r <= ANEIS; r++) {
          const alvo = (r / ANEIS) * comprimento;
          while (j < n - 2 && acumulado[j + 1] < alvo) j++;
          const trecho = acumulado[j + 1] - acumulado[j];
          const u = trecho > 1e-9 ? (alvo - acumulado[j]) / trecho : 0;
          const i0 = Math.max(0, j - 1), i3 = Math.min(n - 1, j + 2);
          ax[r] = curva(cx[i0], cx[j], cx[j + 1], cx[i3], u);
          ay[r] = curva(cy[i0], cy[j], cy[j + 1], cy[i3], u);
          az[r] = curva(cz[i0], cz[j], cz[j + 1], cz[i3], u);
        }

        const { pa, pb } = fio.eixo;
        const ex = pb.x - pa.x, ey = pb.y - pa.y, ez = pb.z - pa.z;
        const e2 = ex * ex + ey * ey + ez * ez || 1;
        for (let r = 0; r <= ANEIS; r++) {
          // tangente
          const r0 = Math.max(0, r - 1), r1 = Math.min(ANEIS, r + 1);
          let tx = ax[r1] - ax[r0], ty = ay[r1] - ay[r0], tz = az[r1] - az[r0];
          let m = Math.hypot(tx, ty, tz) || 1;
          tx /= m; ty /= m; tz /= m;
          // direção "para fora": do eixo do segmento até o centro do anel
          let s = ((ax[r] - pa.x) * ex + (ay[r] - pa.y) * ey + (az[r] - pa.z) * ez) / e2;
          s = Math.min(1, Math.max(0, s));
          let nx = ax[r] - (pa.x + ex * s), ny = ay[r] - (pa.y + ey * s), nz = az[r] - (pa.z + ez * s);
          const d = nx * tx + ny * ty + nz * tz;
          nx -= d * tx; ny -= d * ty; nz -= d * tz;
          m = Math.hypot(nx, ny, nz);
          if (m < 1e-6) { nx = 0; ny = 0; nz = 1; m = 1; }
          nx /= m; ny /= m; nz /= m;
          // lateral = tangente x fora
          const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;

          const t = r / ANEIS;
          let perfil = fio.pontas + (1 - fio.pontas) * Math.pow(Math.sin(Math.PI * t), 0.7);
          if (r === 0 || r === ANEIS) perfil *= 0.3;
          const w = fio.largura * (0.45 + 0.55 * perfil) * Math.sqrt(contracao) * (r === 0 || r === ANEIS ? 0.4 : 1);
          const h = fio.espessura * perfil * contracao * Math.sqrt(contracao);
          for (let k = 0; k < VOLTA; k++) {
            const ang = (2 * Math.PI * k) / VOLTA;
            const c = Math.cos(ang), sn = Math.sin(ang);
            pos[o] = ax[r] + bx * w * c + nx * h * sn;
            pos[o + 1] = ay[r] + by * w * c + ny * h * sn;
            pos[o + 2] = az[r] + bz * w * c + nz * h * sn;
            // normal de uma elipse de semieixos w e h
            let qx = bx * h * c + nx * w * sn, qy = by * h * c + ny * w * sn, qz = bz * h * c + nz * w * sn;
            const q = Math.hypot(qx, qy, qz) || 1;
            nor[o] = qx / q; nor[o + 1] = qy / q; nor[o + 2] = qz / q;
            o += 3;
          }
        }
      }
      posicoes.needsUpdate = true;
      normais.needsUpdate = true;
    }
  }

  /** Pinta de vermelho os músculos principais e, mais claro, os que ajudam. */
  function destacar({ primarios = [], secundarios = [] } = {}) {
    const principais = new Set(primarios.flatMap(idsDoMusculo));
    const auxiliares = new Set(secundarios.flatMap(idsDoMusculo));
    for (const { malha, musculo } of malhas) {
      const tipo = principais.has(musculo.id) ? 'primario' : auxiliares.has(musculo.id) ? 'secundario' : 'neutro';
      const profundo = musculo.profundo && tipo !== 'neutro';
      malha.material = materiais[profundo ? `${tipo}Profundo` : tipo];
      malha.renderOrder = profundo ? 3 : tipo === 'neutro' ? 0 : 2;
    }
  }

  atualizar(); // mede os comprimentos de repouso
  return { atualizar, destacar };
}
