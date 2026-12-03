// Análisis geométrico de la mano a partir de los 21 puntos de MediaPipe.
// Usa las coordenadas 3D "world" (en metros, centradas en la mano) para los ángulos
// y las coordenadas de imagen para la dirección en pantalla.

export const FINGER_NAMES = ["thumb", "index", "middle", "ring", "pinky"];
export const FINGER_LABEL = { thumb: "pulgar", index: "índice", middle: "medio", ring: "anular", pinky: "meñique" };
// [base, articulación 1, articulación 2, punta]
export const CHAINS = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
};
export const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a) => Math.hypot(a.x, a.y, a.z);
const norm = (a) => scale(a, 1 / (len(a) || 1));
const dist = (a, b) => len(sub(a, b));
const DEG = 180 / Math.PI;
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * DEG;

/**
 * @param lm  landmarks de imagen (x, y normalizados; z relativo)
 * @param wl  worldLandmarks (metros)
 * @param handedness etiqueta de MediaPipe ("Left"/"Right")
 * @param aspect ancho/alto del video
 */
export function analyze(lm, wl, handedness, aspect = 16 / 9) {
  // Se acepta "right"/"left" directamente (preferencia del usuario) o la etiqueta de MediaPipe.
  // MediaPipe asume imagen en espejo (selfie); como le pasamos el video sin espejo, su etiqueta queda invertida.
  const hand = handedness === "right" || handedness === "left" ? handedness : handedness === "Left" ? "right" : "left";
  const P = wl;
  const palmSize = dist(P[0], P[9]);

  // ------------------------------------------------ Sistema de referencia de la palma
  // up: muñeca → base del medio. side: base del meñique → base del índice (hacia el pulgar).
  const up = norm(sub(P[9], P[0]));
  let side = norm(sub(P[5], P[17]));
  side = norm(sub(side, scale(up, dot(side, up))));
  // normal saliendo de la palma (corrige el sentido según la mano)
  let normal = norm(cross(side, up));
  if (hand === "left") normal = scale(normal, -1);
  // En coordenadas de cámara z crece alejándose: la palma mira a la cámara si normal.z < 0.
  const facingCam = -normal.z;
  const facing = facingCam > 0.5 ? "front" : facingCam < -0.5 ? "back" : "side";

  // ------------------------------------------------ Dedos
  const fingers = {};
  for (const f of FINGER_NAMES) {
    const [a, b, c, d] = CHAINS[f];
    const base = f === "thumb" ? P[1] : P[0];
    const root = f === "thumb" ? P[0] : P[0];
    const mcp = angle(sub(P[a], f === "thumb" ? root : base), sub(P[b], P[a]));
    const pip = angle(sub(P[b], P[a]), sub(P[c], P[b]));
    const dip = angle(sub(P[c], P[b]), sub(P[d], P[c]));
    const tipReach = dist(P[d], P[0]) / palmSize; // qué tan lejos está la punta de la muñeca
    // 0 = completamente estirado, 1 = completamente cerrado
    const curl = Math.min(1, (pip + dip) / 180);
    let stateName;
    if (f === "thumb") stateName = pip + dip < 50 ? "extended" : "bent";
    else if (pip + dip < 50 && mcp < 45) stateName = "extended";
    else if (pip + dip < 60 && mcp >= 45) stateName = "flat-bent"; // doblado solo en el nudillo
    else if (pip + dip > 150) stateName = "curled";
    else stateName = "hooked"; // garra / medio doblado
    fingers[f] = { mcp, pip, dip, curl, tipReach, state: stateName, dir: norm(sub(P[d], P[a])) };
  }

  // ------------------------------------------------ Contactos y relaciones
  const touch = (i, j) => dist(P[i], P[j]) / palmSize; // < ~0.35 suele ser contacto
  const spread = {
    indexMiddle: angle(fingers.index.dir, fingers.middle.dir),
    middleRing: angle(fingers.middle.dir, fingers.ring.dir),
    ringPinky: angle(fingers.ring.dir, fingers.pinky.dir),
  };

  // Posición del pulgar en el sistema de la palma: (lateral, a lo largo, hacia afuera de la palma)
  const local = (p) => {
    const v = sub(p, P[0]);
    return { side: dot(v, side) / palmSize, up: dot(v, up) / palmSize, out: dot(v, normal) / palmSize };
  };
  const thumbTip = local(P[4]);
  const indexBase = local(P[5]);
  const thumb = {
    tip: thumbTip,
    // lejos del lado del índice = pulgar abierto
    abducted: angle(sub(P[4], P[2]), sub(P[5], P[0])),
    acrossPalm: thumbTip.side < indexBase.side - 0.35, // la punta cruza hacia el meñique
    inFront: thumbTip.out > 0.12, // por delante de la palma
  };

  // ¿índice y medio cruzados? (la punta del medio queda del lado del pulgar respecto al índice)
  const crossed = local(P[12]).side - local(P[8]).side > 0.05;

  // ------------------------------------------------ Dirección en pantalla (vista en espejo, como la ve el usuario)
  const scr = (i) => ({ x: (1 - lm[i].x) * aspect, y: lm[i].y });
  const dirOf = (i, j) => {
    const a = scr(i);
    const b = scr(j);
    return Math.atan2(-(b.y - a.y), b.x - a.x) * DEG; // 90 = arriba, 0 = derecha, -90 = abajo, 180 = izquierda
  };
  const handAngle = dirOf(0, 9);
  const compass = (deg) => {
    if (deg > 45 && deg <= 135) return "up";
    if (deg < -45 && deg >= -135) return "down";
    return Math.abs(deg) <= 45 ? "right" : "left";
  };

  return {
    hand,
    palmSize,
    facing,
    facingCam,
    normal,
    fingers,
    spread,
    thumb,
    crossed,
    touch,
    local: (i) => local(P[i]),
    handAngle,
    pointing: compass(handAngle),
    fingerAngle: (f) => dirOf(CHAINS[f][0], TIP[f]),
    fingerPointing: (f) => compass(dirOf(CHAINS[f][0], TIP[f])),
    screen: scr,
  };
}

export const vec = { sub, add, scale, dot, cross, len, norm, dist, angle };
