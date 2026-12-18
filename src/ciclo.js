// Ritmo de uma repetição: ida, pausa no fim, volta, pausa no início.
// "Ida" é a primeira metade do movimento, seja ela descer (supino, agachamento)
// ou subir (rosca, levantamento terra).
//
// O movimento não tem velocidade constante. A fase em que o músculo cede à carga é
// controlada: arranca, mantém e freia. A fase de esforço arranca forte, perde velocidade
// no ponto de maior dificuldade e desacelera perto do fim. Com o cansaço, esse ponto
// "trava" mais.

const AMOSTRAS = 64;
const degrau = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Transforma um perfil de velocidade em posição (0 a 1) ao longo da fase. */
function integrar(velocidade) {
  const tabela = new Float32Array(AMOSTRAS + 1);
  let soma = 0;
  for (let i = 1; i <= AMOSTRAS; i++) {
    soma += (velocidade((i - 0.5) / AMOSTRAS)) / AMOSTRAS;
    tabela[i] = soma;
  }
  for (let i = 1; i <= AMOSTRAS; i++) tabela[i] /= soma;
  return (x) => {
    const p = Math.min(Math.max(x, 0), 1) * AMOSTRAS;
    const i = Math.min(AMOSTRAS - 1, Math.floor(p));
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (p - i);
  };
}

// cedendo à carga: arranque e freada suaves, velocidade estável no meio
const controlada = integrar((x) => degrau(x / 0.22) * degrau((1 - x) / 0.26) + 0.02);

const comEsforco = new Map();
/** Vencendo a carga: sai forte, perde velocidade no ponto difícil (`travada` de 0 a 1), freia no fim. */
function esforco(travada) {
  const chave = Math.round(travada * 25);
  if (!comEsforco.has(chave)) {
    const queda = chave / 25;
    comEsforco.set(chave, integrar((x) => {
      const pontoDificil = Math.exp(-(((x - 0.36) / 0.15) ** 2));
      return degrau(x / 0.12) * degrau((1 - x) / 0.3) * (1 - 0.72 * queda * pontoDificil) + 0.02;
    }));
  }
  return comEsforco.get(chave);
}

/**
 * @param {{ida: number, pausaFim: number, volta: number, pausaInicio: number}} tempos em segundos
 * @param {{ida: string, pausaFim: string, volta: string, pausaInicio: string}} nomes rótulo de cada fase
 * @param {{esforco?: 'ida'|'volta', travada?: number}} [opcoes]
 *   esforco: fase em que o músculo vence a carga (a subida no supino é 'volta'; na rosca é 'ida')
 *   travada: quanto o movimento perde velocidade no ponto difícil, de 0 (carga leve) a 1
 */
export function criarCiclo(tempos, nomes, { esforco: faseDeEsforco = 'volta', travada = 0.3 } = {}) {
  const ordem = ['ida', 'pausaFim', 'volta', 'pausaInicio'];
  const duracao = ordem.reduce((soma, k) => soma + tempos[k], 0);
  const fases = [];
  let inicio = 0;
  for (const k of ordem) {
    const fim = inicio + tempos[k] / duracao;
    fases.push({ id: k, nome: nomes[k], inicio, fim });
    inicio = fim;
  }
  fases[fases.length - 1].fim = 1;
  const pausaAposEsforco = faseDeEsforco === 'ida' ? 'pausaFim' : 'pausaInicio';

  return {
    duracao,
    fases,
    esforco: faseDeEsforco,
    /** Fase em que o instante t (0 a 1) cai. */
    fase(t) {
      return fases.find((f) => t < f.fim) ?? fases[fases.length - 1];
    },
    /** Quanto da fase atual já passou (0 a 1). */
    naFase(t) {
      const f = this.fase(t);
      return (t - f.inicio) / (f.fim - f.inicio);
    },
    /**
     * Quanto do movimento já foi feito em t (0 a 1): 0 = posição inicial, 1 = fim da ida.
     * @param {number} t
     * @param {{fadiga?: number, amplitude?: number}} [vida] estado da série; ver src/vida.js
     */
    progresso(t, vida) {
      const f = this.fase(t);
      const x = this.naFase(t);
      const curva = (id) => (id === faseDeEsforco ? esforco(Math.min(1, travada + 0.5 * (vida?.fadiga ?? 0))) : controlada);
      let p;
      if (f.id === 'ida') p = curva('ida')(x);
      else if (f.id === 'pausaFim') p = 1;
      else if (f.id === 'volta') p = 1 - curva('volta')(x);
      else p = 0;
      // ao travar no fim do esforço o corpo balança um nada e assenta
      if (f.id === pausaAposEsforco) {
        const assenta = 0.006 * Math.exp(-5 * x) * Math.sin(16 * x);
        p += faseDeEsforco === 'ida' ? -assenta : assenta;
      }
      return p * (vida?.amplitude ?? 1);
    },
    /**
     * Ar nos pulmões em t (0 = vazio, 1 = cheio): inspira enquanto cede à carga,
     * segura na virada e solta durante o esforço.
     */
    folego(t) {
      const f = this.fase(t);
      const x = degrau(this.naFase(t));
      if (f.id === faseDeEsforco) return 1 - 0.75 * x;
      if (f.id === pausaAposEsforco) return 0.25 - 0.1 * Math.sin(Math.PI * x);
      if (f.id === 'ida' || f.id === 'volta') return 0.25 + 0.75 * x; // fase controlada
      return 1; // pausa antes do esforço: ar preso
    },
    /** Intensidade do esforço em t (0 a 1): cresce na fase de esforço, com pico no ponto difícil. */
    intensidade(t) {
      const f = this.fase(t);
      const x = this.naFase(t);
      if (f.id === faseDeEsforco) return Math.min(1, 0.35 + 0.65 * Math.exp(-(((x - 0.38) / 0.3) ** 2)));
      if (f.id === pausaAposEsforco) return 0.35 * (1 - degrau(x / 0.6));
      if (f.id === 'ida' || f.id === 'volta') return 0.15 + 0.2 * x;
      return 0.35; // segurando a carga antes do esforço
    },
  };
}
