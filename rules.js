// Piezas para describir una letra como una lista de condiciones con puntaje (0–1) y corrección.
import { FINGER_LABEL, TIP } from "./hand.js";

// Rampa lineal: 1 cuando x está del lado "good", 0 del lado "bad".
export const soft = (x, good, bad) => {
  const t = (x - bad) / (good - bad);
  return Math.max(0, Math.min(1, t));
};

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const name = (f) => FINGER_LABEL[f];

// ---------------------------------------------------------------- Dedos
export const extended = (f) => ({
  label: `${cap(name(f))} estirado`,
  hint: `Estira el ${name(f)}`,
  test: (h) => {
    const g = h.fingers[f];
    if (f === "thumb") return soft(g.pip + g.dip, 35, 80);
    return Math.min(soft(g.pip + g.dip, 45, 100), soft(g.mcp, 40, 80));
  },
});

export const curled = (f) => ({
  label: `${cap(name(f))} cerrado`,
  hint: `Cierra el ${name(f)} contra la palma`,
  test: (h) => soft(h.fingers[f].pip + h.fingers[f].dip, 150, 100),
});

export const notExtended = (f) => ({
  label: `${cap(name(f))} doblado`,
  hint: `Dobla el ${name(f)}`,
  test: (h) => soft(h.fingers[f].pip + h.fingers[f].dip + h.fingers[f].mcp, 110, 55),
});

// Doblado como garra / en curva (ni recto ni cerrado del todo)
export const hooked = (f) => ({
  label: `${cap(name(f))} en curva`,
  hint: `Curva el ${name(f)}, sin cerrarlo del todo`,
  test: (h) => {
    const s = h.fingers[f].pip + h.fingers[f].dip;
    return Math.min(soft(s, 70, 30), soft(s, 140, 185));
  },
});

// Recto pero doblado en el nudillo (90°)
export const flatBent = (f) => ({
  label: `${cap(name(f))} doblado en el nudillo`,
  hint: `Dobla el ${name(f)} solo en el nudillo, manteniéndolo recto`,
  test: (h) => Math.min(soft(h.fingers[f].mcp, 60, 30), soft(h.fingers[f].pip + h.fingers[f].dip, 50, 100)),
});

// ---------------------------------------------------------------- Contactos
export const touching = (a, b, label, hint) => ({
  label: label ?? `Punta del ${name(a)} toca la del ${name(b)}`,
  hint: hint ?? `Junta la punta del ${name(a)} con la del ${name(b)}`,
  test: (h) => soft(h.touch(TIP[a], TIP[b]), 0.3, 0.6),
});

export const notTouching = (a, b, label, hint) => ({
  label: label ?? `${cap(name(a))} separado del ${name(b)}`,
  hint: hint ?? `Separa el ${name(a)} del ${name(b)}`,
  test: (h) => soft(h.touch(TIP[a], TIP[b]), 0.6, 0.35),
});

// Punta del dedo a cerca de un punto cualquiera de la mano (índice de landmark)
export const tipNear = (a, landmark, label, hint, near = 0.35, far = 0.7) => ({
  label,
  hint,
  test: (h) => soft(h.touch(TIP[a], landmark), near, far),
});

export const together = (a, b) => {
  const key = `${a}${b[0].toUpperCase()}${b.slice(1)}`;
  return {
    label: `${cap(name(a))} y ${name(b)} juntos`,
    hint: `Junta el ${name(a)} y el ${name(b)} (sin separarlos)`,
    test: (h) => soft(h.spread[key], 9, 20),
  };
};

export const spreadApart = (a, b) => {
  const key = `${a}${b[0].toUpperCase()}${b.slice(1)}`;
  return {
    label: `${cap(name(a))} y ${name(b)} separados`,
    hint: `Abre el ${name(a)} y el ${name(b)} en forma de V`,
    test: (h) => soft(h.spread[key], 20, 9),
  };
};

export const crossed = () => ({
  label: "Índice y medio cruzados",
  hint: "Cruza el medio por encima del índice",
  test: (h) => (h.crossed ? 1 : 0),
});

// ---------------------------------------------------------------- Pulgar
export const thumbAlongside = () => ({
  label: "Pulgar pegado al lado del índice",
  hint: "Pon el pulgar recto, pegado al costado de la mano (no encima de los dedos)",
  test: (h) => Math.min(soft(h.thumb.tip.side, 0.25, 0.0), soft(h.fingers.thumb.pip + h.fingers.thumb.dip, 40, 90)),
});

export const thumbAcross = () => ({
  label: "Pulgar cruzado sobre la palma",
  hint: "Dobla el pulgar por delante de la palma",
  test: (h) => soft(h.thumb.tip.side, 0.05, 0.35),
});

export const thumbOut = () => ({
  label: "Pulgar abierto hacia afuera",
  hint: "Abre el pulgar hacia el lado, separado de la mano",
  test: (h) => soft(h.thumb.tip.side, 0.75, 0.55),
});

export const thumbIn = () => ({
  label: "Pulgar recogido",
  hint: "Recoge el pulgar sobre los dedos doblados (no lo saques hacia el lado)",
  test: (h) => soft(h.thumb.tip.side, 0.4, 0.65),
});

// Nudillo del dedo: "inMin" = nudillo casi recto, "inMax" = nudillo doblado
export const knuckle = (f, straight, label, hint) => ({
  label,
  hint,
  test: (h) => (straight ? soft(h.fingers[f].mcp, 35, 60) : soft(h.fingers[f].mcp, 60, 35)),
});

export const thumbOverFingers = () => ({
  label: "Pulgar por delante de los dedos doblados",
  hint: "Apoya el pulgar por delante de los dedos doblados",
  test: (h) => Math.min(soft(h.thumb.tip.out, 0.15, -0.02), soft(h.thumb.tip.side, 0.15, 0.4)),
});

// ---------------------------------------------------------------- Orientación
const FACING_TXT = { front: "Palma hacia la cámara", back: "Dorso hacia la cámara", side: "Palma de lado" };
const FACING_HINT = {
  front: "Gira la mano para que la palma mire a la cámara",
  back: "Gira la mano para que se vea el dorso",
  side: "Gira la mano para que la palma quede de lado",
};

export const facing = (dir) => ({
  label: FACING_TXT[dir],
  hint: FACING_HINT[dir],
  test: (h) => {
    if (dir === "front") return soft(h.facingCam, 0.45, 0.05);
    if (dir === "back") return soft(h.facingCam, -0.45, -0.05);
    return soft(Math.abs(h.facingCam), 0.3, 0.75);
  },
});

const DIR_TXT = { up: "arriba", down: "abajo", side: "al lado", left: "a la izquierda", right: "a la derecha" };
const DIR_ANGLE = { up: 90, down: -90, right: 0, left: 180 };
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

// Dirección de la mano (muñeca → nudillo medio) o de un dedo, en pantalla.
export const pointing = (dir, finger = null) => ({
  label: finger ? `${cap(name(finger))} apunta ${DIR_TXT[dir]}` : `Dedos hacia ${DIR_TXT[dir]}`,
  hint: finger ? `Apunta el ${name(finger)} hacia ${DIR_TXT[dir]}` : `Orienta la mano con los dedos hacia ${DIR_TXT[dir]}`,
  test: (h) => {
    const ang = finger ? h.fingerAngle(finger) : h.handAngle;
    if (dir === "side") return soft(Math.min(angDiff(ang, 0), angDiff(ang, 180)), 35, 65);
    const target = DIR_ANGLE[dir === "right" || dir === "left" ? (h.hand === "left" ? (dir === "right" ? "left" : "right") : dir) : dir];
    return soft(angDiff(ang, target), 35, 65);
  },
});

// ---------------------------------------------------------------- Evaluación
export function evaluate(letter, h) {
  const checks = letter.checks.map((c) => {
    const score = c.test(h);
    return { label: c.label, hint: c.hint, score, ok: score >= 0.5 };
  });
  const score = checks.reduce((s, c) => s + c.score, 0) / checks.length;
  const pass = checks.every((c) => c.ok) && score >= 0.72;
  return { score, checks, pass };
}
