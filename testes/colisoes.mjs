// Auditoria de colisões: em cada exercício e modelo, procura pontos em que a barra, os
// halteres ou as anilhas entram na malha do corpo, o corpo passa do chão ou afunda no banco.
// Mãos e dedos ficam de fora (eles seguram o equipamento); cabelo com transparência também.
//
//   npm start                      (em um terminal)
//   npm run teste:colisoes         (em outro)
//   node testes/colisoes.mjs homem,mulher supino-reto     só esses modelos e exercícios
//   VIVA=1 node testes/colisoes.mjs                       com oscilação e cansaço ligados
//
// Rode sempre que criar ou mexer em um exercício ou acrescentar um modelo.
import { abrirNavegador, abrirModelo, MODELOS, EXERCICIOS } from './navegador.mjs';

const navegador = await abrirNavegador();
const page = await navegador.newPage();
page.on('pageerror', (e) => console.log('ERRO NA PÁGINA', String(e)));
const filtro = EXERCICIOS;
let total = 0;
for (const modelo of MODELOS) {
  await abrirModelo(page, modelo);
  const linhas = await page.evaluate((filtro, viva) => {
    const V = window.visualizador; const rig = V.rig();
    const THREE_V3 = rig.modelo.position.constructor;
    const v3 = (x = 0, y = 0, z = 0) => new THREE_V3(x, y, z);
    const AMOSTRAS = 40, RAIO_BARRA = 0.0145;

    // ---- malhas do corpo, com a marca de quais vértices são da mão ----
    const daMao = new Set();
    for (const l of ['Left', 'Right']) rig.osso(l + 'Hand').traverse((o) => daMao.add(o));
    const malhas = [];
    rig.modelo.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [o.material].flat();
      if (mats.every((m) => m.alphaTest > 0)) return; // cabelo e cílios
      const g = o.geometry; const n = g.attributes.position.count;
      const mao = new Uint8Array(n); const dono = new Array(n);
      const pele = o.isSkinnedMesh && g.attributes.skinIndex;
      let ossoPai = null; for (let a = o.parent; a; a = a.parent) if (a.isBone) { ossoPai = a; break; }
      for (let i = 0; i < n; i++) {
        let b = ossoPai;
        if (pele) { let m = 0; for (let k = 1; k < 4; k++) if (g.attributes.skinWeight.getComponent(i, k) > g.attributes.skinWeight.getComponent(i, m)) m = k; b = o.skeleton.bones[g.attributes.skinIndex.getComponent(i, m)]; }
        mao[i] = b && daMao.has(b) ? 1 : 0; dono[i] = b ? b.name : o.name;
      }
      const idx = g.index ? g.index.array : null;
      malhas.push({ o, n, mao, dono, idx, pos: new Float32Array(n * 3) });
    });
    const p = v3();
    const atualizarMalhas = () => {
      rig.modelo.updateMatrixWorld(true);
      for (const m of malhas) {
        if (m.o.isSkinnedMesh) m.o.skeleton.update();
        for (let i = 0; i < m.n; i++) { m.o.getVertexPosition(i, p).applyMatrix4(m.o.matrixWorld); m.pos[i * 3] = p.x; m.pos[i * 3 + 1] = p.y; m.pos[i * 3 + 2] = p.z; }
      }
    };
    // segmento (a->b) contra triângulos: devolve o primeiro triângulo atingido, ignorando os da mão
    const corta = (ax, ay, az, bx, by, bz) => {
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      for (const m of malhas) {
        const P = m.pos; const tris = m.idx ? m.idx.length / 3 : m.n / 3;
        for (let t = 0; t < tris; t++) {
          const i0 = m.idx ? m.idx[t * 3] : t * 3, i1 = m.idx ? m.idx[t * 3 + 1] : t * 3 + 1, i2 = m.idx ? m.idx[t * 3 + 2] : t * 3 + 2;
          if (m.mao[i0] && m.mao[i1] && m.mao[i2]) continue;
          const x0 = P[i0 * 3], y0 = P[i0 * 3 + 1], z0 = P[i0 * 3 + 2];
          const e1x = P[i1 * 3] - x0, e1y = P[i1 * 3 + 1] - y0, e1z = P[i1 * 3 + 2] - z0;
          const e2x = P[i2 * 3] - x0, e2y = P[i2 * 3 + 1] - y0, e2z = P[i2 * 3 + 2] - z0;
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          const inv = 1 / det; const tx = ax - x0, ty = ay - y0, tz = az - z0;
          const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
          const w = (dx * qx + dy * qy + dz * qz) * inv; if (w < 0 || u + w > 1) continue;
          const s = (e2x * qx + e2y * qy + e2z * qz) * inv; if (s < 0 || s > 1) continue;
          return { dono: m.dono[i0], x: ax + dx * s, y: ay + dy * s, z: az + dz * s };
        }
      }
      return null;
    };
    // um cilindro (eixo de a até b, raio r): testa o eixo e 8 linhas na superfície
    const cilindro = (obj, de, ate, r) => {
      const q = obj.quaternion, c = obj.position;
      const eixo = v3(1, 0, 0).applyQuaternion(q), u = v3(0, 1, 0).applyQuaternion(q), w = v3(0, 0, 1).applyQuaternion(q);
      const a = c.clone().addScaledVector(eixo, de), b = c.clone().addScaledVector(eixo, ate);
      let centro = corta(a.x, a.y, a.z, b.x, b.y, b.z), borda = 0, onde = centro;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2; const ox = (u.x * Math.cos(ang) + w.x * Math.sin(ang)) * r, oy = (u.y * Math.cos(ang) + w.y * Math.sin(ang)) * r, oz = (u.z * Math.cos(ang) + w.z * Math.sin(ang)) * r;
        const h = corta(a.x + ox, a.y + oy, a.z + oz, b.x + ox, b.y + oy, b.z + oz);
        if (h) { borda++; onde ??= h; }
      }
      return { centro: Boolean(centro), borda, onde };
    };

    // disco perpendicular ao eixo do objeto, em x = pos: testa 12 raios do centro até a borda
    const disco = (obj, pos, raio) => {
      const q = obj.quaternion, c = obj.position;
      const eixo = v3(1, 0, 0).applyQuaternion(q), u = v3(0, 1, 0).applyQuaternion(q), w = v3(0, 0, 1).applyQuaternion(q);
      const o = c.clone().addScaledVector(eixo, pos);
      let toques = 0, onde = null;
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2;
        const bx = o.x + (u.x * Math.cos(ang) + w.x * Math.sin(ang)) * raio, by = o.y + (u.y * Math.cos(ang) + w.y * Math.sin(ang)) * raio, bz = o.z + (u.z * Math.cos(ang) + w.z * Math.sin(ang)) * raio;
        const h = corta(o.x, o.y, o.z, bx, by, bz);
        if (h) { toques++; onde ??= h; }
      }
      return { centro: toques >= 6, borda: Math.min(8, toques), onde };
    };
    const anilhasDe = (barra) => {
      const lista = [];
      barra.traverse((o) => { const r = o.geometry?.parameters?.radiusTop; if (r > 0.1) lista.push({ x: o.position.x, raio: r }); });
      return lista;
    };
    const saida = [];
    for (const ex of V.exercicios) {
      if (filtro && !filtro.includes(ex.id)) continue;
      rig.vida = undefined; rig.reiniciar();
      const cena = ex.montar(rig);
      const achados = new Map(); // "dono" -> {pior, ts}
      for (let i = 0; i < AMOSTRAS; i++) {
        const t = i / AMOSTRAS;
        if (viva) rig.vida = { tempo: 3 + i * 0.41, rep: 7, fadiga: 1, amplitude: 0.97, ritmo: 1, folego: ex.ciclo.folego(t), intensidade: ex.ciclo.intensidade(t), parada: false }; rig.reiniciar(); ex.posar(rig, t, cena); rig.finalizar(); atualizarMalhas();
        const pecas = [];
        if (cena.barra) pecas.push(['barra', cilindro(cena.barra, -0.655, 0.655, RAIO_BARRA)]);
        if (cena.halteres) for (const l of [1, -1]) { pecas.push(['halter (pegador)', cilindro(cena.halteres[l], -0.07, 0.07, RAIO_BARRA)]); pecas.push(['halter (peso)', cilindro(cena.halteres[l], 0.07, 0.12, 0.05)]); pecas.push(['halter (peso)', cilindro(cena.halteres[l], -0.12, -0.07, 0.05)]); }
        if (cena.barra) for (const a of anilhasDe(cena.barra)) pecas.push(['anilha', disco(cena.barra, a.x, a.raio)]);
        // corpo contra o chão: ponto mais baixo de toda a malha
        let fundo = Infinity, donoFundo = '';
        for (const m of malhas) for (let k = 0; k < m.n; k++) if (m.pos[k * 3 + 1] < fundo) { fundo = m.pos[k * 3 + 1]; donoFundo = m.dono[k]; }
        if (fundo < -0.012) pecas.push(['chão', { centro: fundo < -0.03, borda: 4, onde: { dono: donoFundo, y: fundo, z: 0 } }]);
        // corpo contra o banco: quanto a malha afunda abaixo do tampo do estofado
        if (cena.base?.banco) {
          const banco = cena.base.banco; const topo = 0.43, zc = banco.position.z;
          let afunda = 0, donoB = '';
          for (const m of malhas) for (let k = 0; k < m.n; k++) {
            const x = m.pos[k * 3], y = m.pos[k * 3 + 1], z = m.pos[k * 3 + 2];
            if (Math.abs(x) < 0.13 && Math.abs(z - zc) < 0.59 && y < topo && y > topo - 0.07 && topo - y > afunda) { afunda = topo - y; donoB = m.dono[k]; }
          }
          if (afunda > 0.03) pecas.push(['banco', { centro: afunda > 0.05, borda: 4, onde: { dono: donoB + ' afunda ' + (afunda * 100).toFixed(1) + ' cm', y: topo - afunda, z: 0 } }]);
        }
        for (const [nome, r] of pecas) {
          if (!r.centro && r.borda === 0) continue;
          const grau = r.centro ? 9 : r.borda; // 9 = eixo dentro do corpo; 1 a 8 = quantas linhas da superfície entram
          const chave = `${nome} x ${r.onde.dono.replace(/^(Left|Right)/, '').replace(/-(esq|dir)$/, '')}`;
          const a = achados.get(chave) ?? { pior: 0, ts: [] };
          if (grau > a.pior) { a.pior = grau; a.quando = t; a.y = r.onde.y; a.z = r.onde.z; }
          a.ts.push(t); achados.set(chave, a);
        }
      }
      if (achados.size === 0) saida.push({ ok: true, texto: `${ex.id}` });
      for (const [chave, a] of achados) saida.push({ ok: false, texto: `${ex.id.padEnd(19)} ${chave.padEnd(34)} ${a.pior === 9 ? 'ATRAVESSA' : 'encosta ' + a.pior + '/8'}  de t=${Math.min(...a.ts).toFixed(2)} a ${Math.max(...a.ts).toFixed(2)} (pior em ${a.quando.toFixed(2)}, y=${(a.y * 100).toFixed(0)} cm z=${(a.z * 100).toFixed(0)} cm)` });
    }
    return saida;
  }, filtro, process.env.VIVA === "1");
  console.log(`\n== ${modelo}`);
  const limpos = linhas.filter((l) => l.ok).map((l) => l.texto);
  for (const l of linhas.filter((l) => !l.ok)) { console.log('  ' + l.texto); total++; }
  if (limpos.length) console.log('  sem contato: ' + limpos.join(', '));
}
await navegador.close();
console.log(total ? `\n${total} contato(s) encontrados` : '\nNenhum contato encontrado');
process.exit(total ? 1 : 0);
