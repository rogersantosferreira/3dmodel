// Rig: posa um avatar com esqueleto no padrão Mixamo usando cinemática inversa.
// Os exercícios dizem ONDE as mãos e os pés devem estar; o rig calcula as
// rotações de ombro, cotovelo, quadril e joelho.
//
// Convenções do espaço do avatar em repouso (pose em T, de pé):
//   +Y = para cima, +Z = para a frente do corpo, +X = lado esquerdo do avatar.
//   lado = +1 é o lado esquerdo do avatar, lado = -1 é o direito.

import * as THREE from 'three';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();

const DEDOS = ['Index', 'Middle', 'Ring', 'Pinky'];

/** Do pulso até o centro de uma barra segurada: ao longo dos dedos e para fora da palma (metros). */
export const PEGADA = { dedos: 0.066, palma: 0.028 };

/** Distâncias da superfície do corpo usadas até o avatar ser medido. Ver src/medidas.js. */
const MEDIDAS_PADRAO = {
  costas: 0.105,
  gluteos: 0.105,
  alturaCostas: 1.3,
  alturaGluteos: 0.95,
  peito: 0.135,
  rosto: 0.12,
  nuca: 0.1,
  alturaNuca: 1.62,
  trapezio: [0, 0.14, -0.112],
  abdomen: [0, -0.05, 0.15],
  frenteCoxa: [0.1, 0.1, 0.098, 0.094, 0.09, 0.084, 0.078, 0.07, 0.066],
  frenteCanela: [0.066, 0.062, 0.058, 0.054, 0.05, 0.047, 0.044, 0.042, 0.042],
};

/** Quaternion de uma base ortonormal cujo eixo X é `dir` e o Y é `eixo` (ortogonalizado). */
function quatDeBase(dir, eixo) {
  const x = dir.clone().normalize();
  const y = eixo.clone().addScaledVector(x, -eixo.dot(x)).normalize();
  const z = V().crossVectors(x, y);
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** Rotação que leva a base (dir0, eixo0) até a base (dir1, eixo1). */
function rotacaoEntreBases(dir0, eixo0, dir1, eixo1) {
  return quatDeBase(dir1, eixo1).multiply(quatDeBase(dir0, eixo0).invert());
}

export class Rig {
  /**
   * @param {THREE.Object3D} modelo raiz do avatar (o manequim ou a cena de um GLB)
   * @param {object} [medidas] distâncias da superfície do corpo; ver src/medidas.js
   */
  constructor(modelo, medidas) {
    this.modelo = modelo;
    this.medidas = { ...MEDIDAS_PADRAO, ...medidas };
    this.ossos = new Map();
    this.repouso = new Map();
    /** Funções chamadas por finalizar(), depois de cada pose (ossos auxiliares, músculos...). */
    this.aoPosar = [];

    modelo.position.set(0, 0, 0);
    modelo.quaternion.identity();
    modelo.updateMatrixWorld(true);
    modelo.traverse((o) => {
      if (!o.isBone) return;
      this.ossos.set(o.name.replace(/^mixamorig:?/i, ''), o);
      this.repouso.set(o, {
        pos: o.position.clone(),
        quat: o.quaternion.clone(),
        posMundo: o.getWorldPosition(V()),
        quatMundo: o.getWorldQuaternion(Q()),
      });
    });

    const frente = new THREE.Vector3(0, 0, 1);
    const tras = new THREE.Vector3(0, 0, -1);
    this.membros = {
      braco: {
        1: this._membro('LeftArm', 'LeftForeArm', 'LeftHand', frente),
        [-1]: this._membro('RightArm', 'RightForeArm', 'RightHand', frente),
      },
      perna: {
        1: this._membro('LeftUpLeg', 'LeftLeg', 'LeftFoot', tras),
        [-1]: this._membro('RightUpLeg', 'RightLeg', 'RightFoot', tras),
      },
    };

    // Referências da mão em repouso: direção dos dedos, normal da palma e eixos de fechamento.
    this.maos = {};
    for (const lado of [1, -1]) {
      const p = lado > 0 ? 'Left' : 'Right';
      const mao = this.osso(`${p}Hand`);
      const dedos = this._pos(`${p}HandMiddle1`).sub(this._pos(mao.name)).normalize();
      // Normal da palma, tirada da posição dos dedos: vale para pose em T, pose em A ou qualquer outra.
      const atraves = this._pos(`${p}HandPinky1`).sub(this._pos(`${p}HandIndex1`));
      const palma = V().crossVectors(atraves, dedos).multiplyScalar(lado);
      palma.addScaledVector(dedos, -palma.dot(dedos)).normalize();
      const polegar = this._pos(`${p}HandThumb2`).sub(this._pos(`${p}HandThumb1`)).normalize();
      this.maos[lado] = {
        prefixo: p,
        dedos,
        palma,
        eixoDedos: V().crossVectors(dedos, palma).normalize(),
        // a base do polegar gira em direção à palma; as pontas fecham de volta em direção aos dedos
        eixoPolegar: V().crossVectors(polegar, palma).normalize(),
        eixoPontaPolegar: V().crossVectors(palma, dedos).normalize(),
      };
    }
  }

  /** Inclui no rig um osso criado depois (ex.: auxiliares da pele), já na posição de repouso. */
  registrarOsso(osso) {
    this.ossos.set(osso.name, osso);
    this.repouso.set(osso, {
      pos: osso.position.clone(),
      quat: osso.quaternion.clone(),
      posMundo: osso.getWorldPosition(V()),
      quatMundo: osso.getWorldQuaternion(Q()),
    });
  }

  /** Conclui a pose do quadro: chame depois de posicionar braços, pernas e tronco. */
  finalizar() {
    for (const funcao of this.aoPosar) funcao(this);
  }

  /**
   * Sobe o ombro (clavícula e escápula). No corpo real, parte do movimento de erguer
   * o braço vem daí: cerca de 1 grau do ombro para cada 2 do braço, acima de 30°.
   * Chame antes de posicionar o braço.
   * @param {1|-1} lado
   * @param {number} angulo radianos; positivo sobe
   */
  elevarOmbro(lado, angulo) {
    this.girar(lado > 0 ? 'LeftShoulder' : 'RightShoulder', new THREE.Vector3(0, 0, 1), lado * angulo);
  }

  osso(nome) {
    const o = this.ossos.get(nome.replace(/^mixamorig:?/i, ''));
    if (!o) throw new Error(`Osso não encontrado no avatar: ${nome}`);
    return o;
  }

  _pos(nome) {
    return this.repouso.get(this.osso(nome)).posMundo.clone();
  }

  _membro(nomeA, nomeB, nomeC, dobra) {
    const a = this.osso(nomeA);
    const b = this.osso(nomeB);
    const c = this.osso(nomeC);
    const pa = this._pos(nomeA);
    const pb = this._pos(nomeB);
    const pc = this._pos(nomeC);
    const dirA = pb.clone().sub(pa).normalize();
    const dirB = pc.clone().sub(pb).normalize();
    // Eixo da dobradiça (cotovelo/joelho) em repouso. Com o membro reto, vem do lado para
    // onde ele dobra; se o avatar já descansa com o membro dobrado, vem da própria dobra.
    let eixoA = V().crossVectors(dirA, dobra).normalize();
    let eixoB = V().crossVectors(dirB, dobra).normalize();
    const daDobra = V().crossVectors(dirA, dirB);
    if (daDobra.length() > 0.15) {
      daDobra.normalize();
      if (daDobra.dot(eixoA) < 0) daDobra.negate();
      eixoA = daDobra;
      eixoB = daDobra.clone();
    }
    return { a, b, c, l1: pa.distanceTo(pb), l2: pb.distanceTo(pc), dirA, dirB, eixoA, eixoB };
  }

  /** Volta todos os ossos e a raiz para a pose de repouso. Chame no início de cada quadro. */
  reiniciar() {
    for (const [osso, r] of this.repouso) {
      osso.position.copy(r.pos);
      osso.quaternion.copy(r.quat);
    }
    this.modelo.position.set(0, 0, 0);
    this.modelo.quaternion.identity();
  }

  /** Posiciona e orienta o avatar inteiro (ex.: deitado no banco). */
  raiz(posicao, quaternion) {
    this.modelo.position.copy(posicao);
    if (quaternion) this.modelo.quaternion.copy(quaternion);
  }

  /** Move o quadril para uma posição do mundo (agachamentos, afundos...). */
  moverQuadril(posMundo) {
    const quadril = this.osso('Hips');
    quadril.parent.updateWorldMatrix(true, false);
    quadril.position.copy(quadril.parent.worldToLocal(posMundo.clone()));
  }

  /**
   * Gira um osso em torno de um eixo dado no espaço do avatar em repouso.
   * Ex.: girar('Spine1', X, 0.2) inclina o tronco para a frente.
   */
  girar(nome, eixo, angulo) {
    const osso = this.osso(nome);
    const r = this.repouso.get(osso);
    const q = Q().setFromAxisAngle(eixo.clone().normalize(), angulo);
    const local = r.quatMundo.clone().invert().multiply(q).multiply(r.quatMundo);
    osso.quaternion.multiply(local);
  }

  /** Posição atual de um osso no mundo. */
  posicaoMundo(nome) {
    const osso = this.osso(nome);
    osso.updateWorldMatrix(true, false);
    return V().setFromMatrixPosition(osso.matrixWorld);
  }

  /** Converte um ponto do espaço local de um osso para o mundo. */
  pontoDoOsso(nome, deslocamentoMundoRepouso) {
    const osso = this.osso(nome);
    const r = this.repouso.get(osso);
    osso.updateWorldMatrix(true, false);
    const q = Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(osso.matrixWorld));
    const delta = q.multiply(r.quatMundo.clone().invert());
    return V().setFromMatrixPosition(osso.matrixWorld).add(deslocamentoMundoRepouso.clone().applyQuaternion(delta));
  }

  /** Rotação atual do osso em relação ao repouso, no mundo. */
  rotacaoDoOsso(nome) {
    const osso = this.osso(nome);
    osso.updateWorldMatrix(true, false);
    const q = Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(osso.matrixWorld));
    return q.multiply(this.repouso.get(osso).quatMundo.clone().invert());
  }

  /** Alcance máximo do membro (comprimento com o braço/perna estendido). */
  alcance(tipo, lado) {
    const m = this.membros[tipo][lado];
    return m.l1 + m.l2;
  }

  /** IK de dois ossos: leva a ponta do membro até `alvo`, com cotovelo/joelho apontando para `polo`. */
  _resolver(m, alvo, polo) {
    const pai = m.a.parent;
    pai.updateWorldMatrix(true, false);
    const origem = m.a.position.clone().applyMatrix4(pai.matrixWorld);
    const qPai = Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(pai.matrixWorld));

    const ate = alvo.clone().sub(origem);
    const maximo = (m.l1 + m.l2) * 0.9995;
    const minimo = Math.abs(m.l1 - m.l2) + 1e-4;
    const d = THREE.MathUtils.clamp(ate.length(), minimo, maximo);
    const eixo = ate.normalize();

    const ao = (m.l1 * m.l1 - m.l2 * m.l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, m.l1 * m.l1 - ao * ao));
    const poloPerp = polo.clone().addScaledVector(eixo, -polo.dot(eixo));
    if (poloPerp.lengthSq() < 1e-8) poloPerp.set(0, 0, 1).addScaledVector(eixo, -eixo.z);
    poloPerp.normalize();

    const meio = origem.clone().addScaledVector(eixo, ao).addScaledVector(poloPerp, h);
    const ponta = origem.clone().addScaledVector(eixo, d);
    const d1 = meio.clone().sub(origem).normalize();
    const d2 = ponta.clone().sub(meio).normalize();

    // direção em que o segundo osso dobra, perpendicular ao primeiro
    const dobra = d2.clone().addScaledVector(d1, -d2.dot(d1));
    if (dobra.lengthSq() < 1e-8) dobra.copy(poloPerp).negate();
    dobra.normalize();
    const dobradica = V().crossVectors(d1, dobra).normalize();

    const qA = rotacaoEntreBases(m.dirA, m.eixoA, d1, dobradica).multiply(this.repouso.get(m.a).quatMundo);
    const qB = rotacaoEntreBases(m.dirB, m.eixoB, d2, dobradica).multiply(this.repouso.get(m.b).quatMundo);
    m.a.quaternion.copy(qPai.invert().multiply(qA));
    m.b.quaternion.copy(qA.clone().invert().multiply(qB));
    return { qA, qB, d2, origem, meio, ponta };
  }

  /**
   * Posiciona um braço.
   * @param {1|-1} lado
   * @param {THREE.Vector3} alvoPulso posição do pulso no mundo
   * @param {THREE.Vector3} polo direção para onde o cotovelo aponta
   * @param {{dedos: THREE.Vector3, palma: THREE.Vector3}} [mao] orientação da mão no mundo
   */
  ikBraco(lado, alvoPulso, polo, mao) {
    const m = this.membros.braco[lado];
    const r = this._resolver(m, alvoPulso, polo);
    if (!mao) return r;

    const ref = this.maos[lado];
    const rep = this.repouso.get(m.c);
    const qMao = rotacaoEntreBases(ref.dedos, ref.palma, mao.dedos, mao.palma).multiply(rep.quatMundo);

    // Divide a torção do punho com o antebraço (pronação), para a malha não "torcer" no pulso.
    const qMaoSemTorcer = r.qB.clone().multiply(rep.quat);
    const delta = qMao.clone().multiply(qMaoSemTorcer.invert());
    const p = r.d2.x * delta.x + r.d2.y * delta.y + r.d2.z * delta.z;
    const torcao = new THREE.Quaternion(r.d2.x * p, r.d2.y * p, r.d2.z * p, delta.w).normalize();
    if (torcao.w < 0) torcao.set(-torcao.x, -torcao.y, -torcao.z, -torcao.w);
    const qB = Q().slerp(torcao, 0.6).multiply(r.qB);

    m.b.quaternion.copy(r.qA.clone().invert().multiply(qB));
    m.c.quaternion.copy(qB.clone().invert().multiply(qMao));
    return r;
  }

  /**
   * Posiciona uma perna com o pé apoiado e plano.
   * @param {1|-1} lado
   * @param {THREE.Vector3} alvoTornozelo posição do tornozelo no mundo
   * @param {THREE.Vector3} polo direção para onde o joelho aponta
   * @param {number} [guinada] giro do pé em torno do eixo vertical (radianos)
   */
  ikPerna(lado, alvoTornozelo, polo, guinada = 0) {
    const m = this.membros.perna[lado];
    const r = this._resolver(m, alvoTornozelo, polo);
    const qPe = Q()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), guinada)
      .multiply(this.repouso.get(m.c).quatMundo);
    m.c.quaternion.copy(r.qB.clone().invert().multiply(qPe));
    return r;
  }

  /** Altura do tornozelo quando o pé está plano no chão. */
  get alturaTornozelo() {
    return this.repouso.get(this.osso('LeftFoot')).posMundo.y;
  }

  /**
   * Fecha a mão em torno de uma barra ou pegador. Os dedos passam por um lado
   * e o polegar abraça pelo lado oposto.
   * @param {1|-1} lado
   * @param {number[]} dedos ângulos das 3 falanges (radianos)
   * @param {number[]} polegar [giro da base em direção à palma, fechamento da 2ª falange, da 3ª]
   */
  fecharMao(lado, dedos = [1.5, 1.45, 0.9], polegar = [1.3, 0.75, 0.9]) {
    const ref = this.maos[lado];
    for (const dedo of DEDOS) {
      for (let i = 0; i < 3; i++) this.girar(`${ref.prefixo}Hand${dedo}${i + 1}`, ref.eixoDedos, dedos[i]);
    }
    // A base do polegar cruza a palma por baixo da barra; as pontas sobem em volta dela.
    this.girar(`${ref.prefixo}HandThumb1`, ref.eixoPolegar, polegar[0]);
    const base = Q().setFromAxisAngle(ref.eixoPolegar, polegar[0]);
    const eixoPonta = ref.eixoPontaPolegar.clone().applyQuaternion(base.invert());
    this.girar(`${ref.prefixo}HandThumb2`, eixoPonta, polegar[1]);
    this.girar(`${ref.prefixo}HandThumb3`, eixoPonta, polegar[2]);
  }

  /**
   * Abre a mão para apoiar a palma em uma superfície: dedos estendidos e polegar afastado.
   * Em repouso a mão de um personagem fica relaxada, com os dedos e o polegar um pouco
   * dobrados para o lado da palma; apoiada assim, eles entrariam no chão.
   */
  espalmar(lado) {
    this.fecharMao(lado, [-0.14, -0.12, -0.1], [-0.6, -0.15, -0.1]);
  }

  /**
   * Segura uma barra ou pegador: leva a mão até `ponto` (centro da barra na altura
   * da mão), orienta a palma e fecha os dedos.
   * @param {1|-1} lado
   * @param {THREE.Vector3} ponto centro da barra onde a mão segura
   * @param {THREE.Vector3} polo direção para onde o cotovelo aponta
   * @param {{dedos: THREE.Vector3, palma: THREE.Vector3}} mao direção dos dedos e da palma (unitários, perpendiculares)
   */
  segurar(lado, ponto, polo, mao) {
    const pulso = ponto
      .clone()
      .addScaledVector(mao.dedos, -PEGADA.dedos)
      .addScaledVector(mao.palma, -PEGADA.palma);
    const r = this.ikBraco(lado, pulso, polo, mao);
    this.fecharMao(lado);
    return r;
  }

  /** Comprimento dos dois ossos de um membro: { l1, l2 }. */
  comprimentos(tipo, lado) {
    const m = this.membros[tipo][lado];
    return { l1: m.l1, l2: m.l2 };
  }
}
