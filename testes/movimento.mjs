// Teste de movimento: reproduz duas séries inteiras de cada exercício, quadro a quadro
// (60 por segundo), com respiração, oscilação e cansaço ligados, e procura saltos na
// animação, valores inválidos e mãos soltas da barra.
//
//   npm start                      (em um terminal)
//   npm run teste:movimento        (em outro)
//   node testes/movimento.mjs homem levantamento-terra    só esse modelo e exercício
import { abrirNavegador, abrirModelo, MODELOS, EXERCICIOS } from './navegador.mjs';

const navegador = await abrirNavegador();
const page = await navegador.newPage();
const erros = [];
page.on('pageerror', (e) => erros.push(String(e)));
let falhas = 0;
for (const modelo of MODELOS) {
  console.log(`\n== ${modelo}`);
  const lista = EXERCICIOS ?? (await (async () => { await abrirModelo(page, modelo); return page.evaluate(() => window.visualizador.exercicios.map((e) => e.id)); })());
  for (const id of lista) {
    await abrirModelo(page, modelo, id);
    const r = await page.evaluate(() => {
      const V = window.visualizador; const rig = V.rig(); const cena = V.estado.montagem;
      let anterior = null, pior = 0, quem = '', quando = 0, nan = 0, maoMin = Infinity, maoMax = -Infinity, quadros = 0, reps = 0;
      while (V.estado.repeticoes < 16 && quadros < 20000) {
        V.avancar(1 / 60); quadros++;
        rig.modelo.updateMatrixWorld(true);
        const q = new Map();
        for (const [nome, o] of rig.ossos) { q.set(nome, o.quaternion.clone()); if ([o.quaternion.x, o.quaternion.w, o.position.x, o.position.y].some(Number.isNaN)) nan++; }
        if (anterior) for (const [nome, qa] of q) { const a = qa.angleTo(anterior.get(nome)) * 180 / Math.PI; if (a > pior) { pior = a; quem = nome; quando = quadros; } }
        anterior = q;
        if (cena.barra) for (const p of ['Left', 'Right']) {
          const m = rig.posicaoMundo(p + 'Hand');
          // distância do pulso ao eixo da barra (reta que passa pelo centro, na direção dela)
          const eixo = cena.barra.getWorldDirection(m.clone()).set(1, 0, 0).applyQuaternion(cena.barra.quaternion);
          const d = m.clone().sub(cena.barra.position); const ao = d.dot(eixo);
          const dist = Math.sqrt(Math.max(0, d.lengthSq() - ao * ao));
          maoMin = Math.min(maoMin, dist); maoMax = Math.max(maoMax, dist);
        }
      }
      return { pior, quem, quando, nan, maoMin, maoMax, quadros, segundos: V.estado.vida.tempo };
    });
    const solta = r.maoMax - r.maoMin > 0.004, salto = r.pior > 6;
    const ok = !r.nan && !solta && !salto;
    if (!ok) falhas++;
    console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${id.padEnd(19)} 16 reps em ${r.segundos.toFixed(0)} s | NaN ${r.nan} | maior giro por quadro ${r.pior.toFixed(2)}° (${r.quem}, quadro ${r.quando}) | mão-barra ${r.maoMin === Infinity ? '—' : (r.maoMin * 100).toFixed(1) + '–' + (r.maoMax * 100).toFixed(1) + ' cm'}`);
  }
}
await navegador.close();
if (erros.length) console.log('ERROS DE PÁGINA: ' + [...new Set(erros)].join(' | ').slice(0, 800));
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo passou');
process.exit(falhas || erros.length ? 1 : 0);
