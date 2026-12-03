// Mano sintética: genera los 21 puntos de MediaPipe a partir de ángulos de articulaciones.
// Se usa para dibujar la referencia de cada letra y para probar las reglas sin cámara.

const DEG = Math.PI / 180;

// Sistema local de una mano DERECHA: x hacia el pulgar, y hacia los dedos, z saliendo de la palma.
const PALM = {
  0: [0, 0, 0],
  1: [0.2, 0.2, 0.06],
  5: [0.3, 0.95, 0],
  9: [0.06, 1.0, 0],
  13: [-0.17, 0.94, 0],
  17: [-0.36, 0.84, 0],
};
const SEG = {
  index: [0.45, 0.27, 0.22],
  middle: [0.5, 0.31, 0.23],
  ring: [0.47, 0.29, 0.22],
  pinky: [0.36, 0.22, 0.2],
  thumb: [0.36, 0.3, 0.25],
};
const BASE = { index: 5, middle: 9, ring: 13, pinky: 17 };
const SPLAY = { index: 6, middle: 0, ring: -6, pinky: -13 }; // abertura natural (grados)

const v = (x, y, z) => ({ x, y, z });
const add = (a, b) => v(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a, k) => v(a.x * k, a.y * k, a.z * k);
const nrm = (a) => mul(a, 1 / Math.hypot(a.x, a.y, a.z));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

// Cadena: cada segmento gira "flex" grados desde la dirección d0 hacia la dirección bend.
function chain(start, d0, bend, lengths, flex) {
  const pts = [];
  let p = start;
  let ang = 0;
  const b = nrm(add(bend, mul(d0, -dot(bend, d0))));
  lengths.forEach((L, i) => {
    ang += flex[i] * DEG;
    const d = add(mul(d0, Math.cos(ang)), mul(b, Math.sin(ang)));
    p = add(p, mul(d, L));
    pts.push(p);
  });
  return pts;
}

/**
 * pose = {
 *   index|middle|ring|pinky: [nudillo, medio, punta] (grados de flexión), spread: extra de abertura
 *   thumb: { abd, opp, flex: [mcp, ip] }   abd: abertura lateral, opp: hacia la palma
 *   rot: { yaw, pitch, roll }              orientación global (grados)
 *   cross: true para cruzar medio sobre índice
 * }
 */
export function synthHand(pose, { hand = "right", aspect = 16 / 9 } = {}) {
  const P = {};
  for (const [k, p] of Object.entries(PALM)) P[k] = v(...p);

  for (const f of ["index", "middle", "ring", "pinky"]) {
    const [m, pi, di] = pose[f] ?? [0, 0, 0];
    let splay = (SPLAY[f] + (pose.spread ?? 0) * Math.sign(SPLAY[f])) * DEG;
    if (pose.cross && f === "middle") splay = 26 * DEG;
    const d0 = v(Math.sin(splay), Math.cos(splay), 0);
    const pts = chain(P[BASE[f]], d0, v(0, 0, 1), SEG[f], [m, pi, di]);
    if (pose.cross && f === "middle") pts.forEach((p) => (p.z += 0.08));
    pts.forEach((p, i) => (P[BASE[f] + 1 + i] = p));
  }

  const t = pose.thumb ?? { abd: 30, opp: 0, flex: [0, 0] };
  const a = (t.abd ?? 30) * DEG;
  const o = (t.opp ?? 0) * DEG;
  let d0 = nrm(add(mul(v(0.45, 0.9, 0), Math.cos(a)), mul(v(1, 0, 0), Math.sin(a))));
  d0 = nrm(add(mul(d0, Math.cos(o)), mul(v(0, 0, 1), Math.sin(o))));
  const bend = v(-1, -0.15, 0.7);
  const th = chain(P[1], d0, bend, SEG.thumb, [0, ...(t.flex ?? [0, 0])]);
  th.forEach((p, i) => (P[2 + i] = p));

  // Orientación global
  const r = pose.rot ?? {};
  const rot = (p) => {
    let { x, y, z } = p;
    const cy = Math.cos((r.yaw ?? 0) * DEG);
    const sy = Math.sin((r.yaw ?? 0) * DEG);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    const cp = Math.cos((r.pitch ?? 0) * DEG);
    const sp = Math.sin((r.pitch ?? 0) * DEG);
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const cr = Math.cos((r.roll ?? 0) * DEG);
    const sr = Math.sin((r.roll ?? 0) * DEG);
    [x, y] = [x * cr - y * sr, x * sr + y * cr];
    return v(x, y, z);
  };

  const sx = hand === "left" ? -1 : 1;
  const world = [];
  const image = [];
  for (let i = 0; i < 21; i++) {
    const q = rot(P[i]);
    // local → cámara: x igual (espejado si es izquierda), y hacia abajo, z alejándose
    const c = v(sx * q.x, -q.y, -q.z);
    world.push(mul(c, 0.085));
    image.push({ x: 0.5 + (c.x * 0.28) / aspect, y: 0.72 + c.y * 0.28, z: c.z * 0.28 });
  }
  return { world, image, handedness: hand === "right" ? "Left" : "Right" };
}

// ---------------------------------------------------------------- Dibujo de referencia
const SKIN = "#f2c6a0";
const SKIN_DARK = "#c98f6b";
const FINGER_PATHS = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

/** Dibuja la mano sintética como se vería en el espejo (como la ve el alumno en su cámara). */
export function drawReference(ctx, pose, w, h, hand = "right") {
  const { world } = synthHand(pose, { hand });
  // espejo para que coincida con el video mostrado
  const pts = world.map((p) => ({ x: -p.x, y: p.y, z: p.z }));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const s = Math.min((w * 0.78) / (maxX - minX || 1), (h * 0.78) / (maxY - minY || 1));
  const P = pts.map((p) => ({ x: w / 2 + (p.x - (minX + maxX) / 2) * s, y: h / 2 + (p.y - (minY + maxY) / 2) * s, z: p.z }));
  const width = 0.016 * s;

  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Palma
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = SKIN;
  ctx.lineWidth = width * 1.6;
  ctx.beginPath();
  [0, 1, 5, 9, 13, 17].forEach((i, k) => (k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dedos, del más lejano al más cercano a la cámara
  const segs = [];
  for (const path of FINGER_PATHS) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = P[path[i]];
      const b = P[path[i + 1]];
      segs.push({ a, b, z: (a.z + b.z) / 2, tip: i === path.length - 2 });
    }
  }
  segs.sort((p, q) => q.z - p.z);
  for (const sg of segs) {
    ctx.strokeStyle = SKIN_DARK;
    ctx.lineWidth = width * (sg.tip ? 1.0 : 1.12) + 3;
    ctx.beginPath();
    ctx.moveTo(sg.a.x, sg.a.y);
    ctx.lineTo(sg.b.x, sg.b.y);
    ctx.stroke();
    ctx.strokeStyle = SKIN;
    ctx.lineWidth = width * (sg.tip ? 1.0 : 1.12);
    ctx.stroke();
  }
  // Uñas
  for (const tip of [4, 8, 12, 16, 20]) {
    ctx.fillStyle = "#f8e1d0";
    ctx.beginPath();
    ctx.arc(P[tip].x, P[tip].y, width * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}
