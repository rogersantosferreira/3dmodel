// Ritmo de uma repetição: ida, pausa no fim, volta, pausa no início.
// "Ida" é a primeira metade do movimento, seja ela descer (supino, agachamento)
// ou subir (rosca, levantamento terra).

const suave = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);

/**
 * @param {{ida: number, pausaFim: number, volta: number, pausaInicio: number}} tempos em segundos
 * @param {{ida: string, pausaFim: string, volta: string, pausaInicio: string}} nomes rótulo de cada fase
 */
export function criarCiclo(tempos, nomes) {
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

  return {
    duracao,
    fases,
    /** Fase em que o instante t (0 a 1) cai. */
    fase(t) {
      return fases.find((f) => t < f.fim) ?? fases[fases.length - 1];
    },
    /** Quanto do movimento já foi feito em t (0 a 1): 0 = posição inicial, 1 = fim da ida. */
    progresso(t) {
      const f = this.fase(t);
      const x = (t - f.inicio) / (f.fim - f.inicio);
      if (f.id === 'ida') return suave(x);
      if (f.id === 'pausaFim') return 1;
      if (f.id === 'volta') return 1 - suave(x);
      return 0;
    },
  };
}
