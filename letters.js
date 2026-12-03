// Alfabeto dactilológico de la Lengua de Señas Colombiana (LSC).
// Fuentes: INSOR / Instituto Caro y Cuervo, "Diccionario básico de la LSC" (2006), alfabeto manual p. 573;
// FENASCOL, "Lengua de Señas Colombiana, Tomo 1" (contraportada); tesis U. Distrital, UPN y Univalle
// (letras con movimiento: G, H, J, Ñ, S, Z). Ver README para los enlaces.
//
// Cada letra tiene:
//   desc    instrucción para el alumno (mano derecha; con la izquierda es en espejo)
//   checks  condiciones que se evalúan en cada cuadro (ver rules.js)
//   motion  (opcional) movimiento que debe hacerse
//   pose    pose de la mano sintética que se dibuja como referencia (ver handmodel.js)

import {
  extended, curled, notExtended, hooked, flatBent, touching, tipNear, together, spreadApart, crossed,
  thumbAlongside, thumbAcross, thumbOut, thumbIn, knuckle, pointing, soft,
} from "./rules.js";

const FOUR = ["index", "middle", "ring", "pinky"];
const allCurled = (...fs) => fs.map(curled);

// Formas típicas de los dedos para la mano sintética: [nudillo, medio, punta]
const EXT = [0, 0, 0];
const CURL = [80, 100, 70];
const HOOK = [25, 75, 55];
const FLAT = [85, 5, 5];

// ---------------------------------------------------------------- Condiciones especiales
const thumbStraightUp = {
  label: "Pulgar estirado hacia arriba, junto al índice",
  hint: "Estira el pulgar hacia arriba, pegado al índice",
  test: (h) => Math.min(soft(h.fingers.thumb.pip + h.fingers.thumb.dip, 35, 75), soft(h.thumb.abducted, 30, 50), soft(h.thumb.tip.side, 0.5, 0.7)),
};

const thumbBent = {
  label: "Pulgar doblado",
  hint: "Dobla el pulgar",
  test: (h) => soft(h.fingers.thumb.pip + h.fingers.thumb.dip, 60, 25),
};

const fingersStraight = (...fs) => ({
  label: "Dedos rectos (sin curvar)",
  hint: "Mantén los dedos rectos; solo se juntan las puntas",
  test: (h) => Math.min(...fs.map((f) => soft(h.fingers[f].pip + h.fingers[f].dip, 70, 120))),
});

const fingersCurved = (...fs) => ({
  label: "Dedos curvos",
  hint: "Curva los dedos",
  test: (h) => Math.min(...fs.map((f) => soft(h.fingers[f].pip + h.fingers[f].dip, 90, 60))),
});

const opening = (min, max, label, hint) => ({
  label,
  hint,
  test: (h) => {
    const d = h.touch(4, 8);
    return Math.min(soft(d, min + 0.1, min), soft(d, max - 0.1, max + 0.1));
  },
});

const handUpright = pointing("up");

// ---------------------------------------------------------------- Movimientos
// Trayectorias en pantalla (x a la derecha, y hacia abajo), vistas como en un espejo, mano derecha.
const J_PATH = [
  [0, 0], [0, 0.3], [0, 0.6], [-0.08, 0.8], [-0.25, 0.9], [-0.4, 0.8], [-0.45, 0.6],
].map(([x, y]) => ({ x, y }));

const S_PATH = [
  [0.5, 0.08], [0.32, 0], [0.12, 0.04], [0.02, 0.18], [0.1, 0.36], [0.3, 0.48], [0.45, 0.6],
  [0.5, 0.78], [0.4, 0.94], [0.2, 1.0], [0, 0.94],
].map(([x, y]) => ({ x, y }));

const Z_PATH = [
  [0, 0], [0.5, 0], [1, 0], [0.66, 0.33], [0.33, 0.66], [0, 1], [0.5, 1], [1, 1],
].map(([x, y]) => ({ x, y }));

const fromVertical = (h, f) => {
  const a = h.fingerAngle(f);
  return Math.abs(((a - 90 + 540) % 360) - 180);
};

// ---------------------------------------------------------------- Letras
export const LETTERS = [
  {
    id: "A",
    desc: "Puño cerrado con el <b>pulgar estirado hacia arriba</b>, pegado al costado del índice.",
    checks: [...allCurled(...FOUR), knuckle("middle", false, "Dedos cerrados en puño", "Cierra los dedos en un puño apretado"), knuckle("index", false, "Índice cerrado en el puño", "Cierra también el índice"), thumbAlongside()],
    pose: { index: CURL, middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: 2, opp: 0, flex: [0, 0] }, rot: { yaw: 35 } },
  },
  {
    id: "B",
    desc: "Los cuatro dedos <b>estirados y juntos</b> hacia arriba, con el <b>pulgar doblado sobre la palma</b>. Palma hacia el frente.",
    checks: [...FOUR.map(extended), together("index", "middle"), together("middle", "ring"), thumbAcross(), handUpright],
    pose: { index: EXT, middle: EXT, ring: EXT, pinky: EXT, spread: -6, thumb: { abd: -15, opp: 65, flex: [35, 25] } },
  },
  {
    id: "C",
    desc: "Todos los dedos <b>curvos</b>, con el pulgar enfrente, formando una <b>C</b>. Se ve de lado.",
    checks: [...FOUR.map(hooked), opening(0.45, 1.4, "Abertura entre pulgar e índice", "Deja un espacio entre el pulgar y los dedos, como una C")],
    pose: { index: [30, 60, 40], middle: [30, 60, 40], ring: [30, 60, 40], pinky: [30, 60, 40], thumb: { abd: 30, opp: 30, flex: [15, 15] }, rot: { yaw: 70 } },
  },
  {
    id: "D",
    desc: "<b>Índice estirado</b> hacia arriba; medio, anular y meñique doblados, con el <b>pulgar tocando la punta del medio</b> (forman un círculo).",
    checks: [extended("index"), pointing("up", "index"), notExtended("middle"), notExtended("ring"), notExtended("pinky"), thumbBent, tipNear("thumb", 12, "Pulgar toca la punta del medio", "Junta la punta del pulgar con la del medio (forman un círculo)", 0.4, 0.7)],
    pose: { index: EXT, middle: [45, 85, 50], ring: [55, 95, 60], pinky: [65, 95, 60], thumb: { abd: -30, opp: 10, flex: [10, 60] } },
  },
  {
    id: "E",
    desc: "Los cuatro dedos <b>doblados en garra</b>, con las puntas hacia abajo, y el <b>pulgar doblado debajo</b> de las puntas.",
    checks: [...FOUR.map(notExtended), knuckle("middle", true, "Dedos en garra (nudillos rectos)", "Dobla solo las puntas de los dedos, sin cerrar el puño"), thumbAcross(), thumbBent],
    pose: { index: [20, 100, 75], middle: [20, 100, 75], ring: [20, 100, 75], pinky: [20, 100, 75], thumb: { abd: -10, opp: 60, flex: [45, 30] } },
  },
  {
    id: "F",
    desc: "<b>Índice y pulgar estirados hacia arriba, juntos</b>; medio, anular y meñique cerrados.",
    checks: [extended("index"), pointing("up", "index"), ...allCurled("middle", "ring", "pinky"), thumbStraightUp],
    pose: { index: EXT, middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: -2, opp: 5, flex: [0, 0] }, rot: { yaw: 25 } },
  },
  {
    id: "G",
    desc: "Índice estirado y los demás dedos cerrados; luego <b>dobla el índice hacia abajo</b> mientras giras un poco la muñeca.",
    checks: [...allCurled("middle", "ring", "pinky")],
    motion: {
      type: "transition",
      from: (h) => extended("index").test(h),
      to: (h) => Math.min(soft(h.fingers.index.pip + h.fingers.index.dip, 80, 40), soft(h.fingers.index.pip + h.fingers.index.dip, 175, 205)),
      label: "Movimiento: el índice se dobla hacia abajo",
      hint: "Empieza con el índice estirado y dóblalo como un gancho",
    },
    pose: { index: [10, 60, 50], middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: -5, opp: 50, flex: [30, 20] }, rot: { yaw: 40 } },
  },
  {
    id: "H",
    desc: "<b>Índice y medio estirados y juntos</b>, anular y meñique cerrados; <b>inclina los dedos hacia abajo</b>, hacia el lado contrario.",
    checks: [extended("index"), extended("middle"), together("index", "middle"), ...allCurled("ring", "pinky")],
    motion: {
      type: "transition",
      from: (h) => soft(fromVertical(h, "index"), 30, 55),
      to: (h) => soft(fromVertical(h, "index"), 60, 40),
      label: "Movimiento: los dedos se inclinan hacia abajo",
      hint: "Empieza con los dedos hacia arriba y bájalos inclinándolos",
    },
    pose: { index: EXT, middle: EXT, ring: CURL, pinky: CURL, spread: -6, thumb: { abd: -10, opp: 60, flex: [35, 25] }, rot: { roll: 45 } },
  },
  {
    id: "I",
    desc: "<b>Meñique estirado</b> hacia arriba; los demás dedos cerrados con el pulgar encima.",
    checks: [extended("pinky"), ...allCurled("index", "middle", "ring"), thumbIn()],
    pose: { index: CURL, middle: CURL, ring: CURL, pinky: EXT, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "J",
    desc: "Forma de la <b>I</b> (meñique arriba) y <b>dibuja una J</b> con el meñique: hacia abajo y curvando hacia el pulgar.",
    checks: [extended("pinky"), ...allCurled("index", "middle", "ring")],
    motion: { type: "path", point: 20, template: J_PATH, minLength: 1.0, label: "Movimiento: dibuja una J con el meñique", hint: "Baja el meñique y curva hacia el lado del pulgar" },
    pose: { index: CURL, middle: CURL, ring: CURL, pinky: EXT, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "K",
    desc: "<b>Índice</b> hacia arriba y <b>medio</b> estirado inclinado hacia adelante; el <b>pulgar entre los dos</b>, tocando el medio. Anular y meñique cerrados.",
    checks: [
      extended("index"),
      { label: "Medio estirado hacia adelante", hint: "Estira el medio, inclinado hacia adelante", test: (h) => soft(h.fingers.middle.pip + h.fingers.middle.dip, 60, 110) },
      knuckle("middle", false, "Medio inclinado hacia adelante", "Inclina el medio hacia adelante desde el nudillo"),
      ...allCurled("ring", "pinky"),
      tipNear("thumb", 10, "Pulgar entre índice y medio", "Pon la punta del pulgar entre el índice y el medio", 0.4, 0.75),
      spreadApart("index", "middle"),
    ],
    pose: { index: EXT, middle: [65, 10, 5], ring: CURL, pinky: CURL, thumb: { abd: -30, opp: 0, flex: [0, 0] } },
  },
  {
    id: "L",
    desc: "<b>Índice</b> hacia arriba y <b>pulgar</b> estirado hacia el lado, formando una <b>L</b>. Los demás dedos cerrados.",
    checks: [extended("index"), pointing("up", "index"), extended("thumb"), thumbOut(), ...allCurled("middle", "ring", "pinky")],
    pose: { index: EXT, middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: 75, opp: 0, flex: [0, 0] } },
  },
  {
    id: "M",
    desc: "Mano cerrada con <b>índice, medio y anular colgando hacia abajo</b> sobre el pulgar; meñique cerrado.",
    checks: [
      pointing("down", "index"),
      pointing("down", "middle"),
      pointing("down", "ring"),
      fingersStraight("index", "middle", "ring"),
      notExtended("pinky"),
    ],
    pose: { index: [80, 25, 10], middle: [80, 25, 10], ring: [80, 25, 10], pinky: CURL, spread: -6, thumb: { abd: -10, opp: 60, flex: [30, 10] }, rot: { pitch: 75 } },
  },
  {
    id: "N",
    desc: "Mano cerrada con <b>índice y medio colgando hacia abajo</b> sobre el pulgar; anular y meñique cerrados.",
    checks: [
      pointing("down", "index"),
      pointing("down", "middle"),
      fingersStraight("index", "middle"),
      { label: "Anular cerrado (no hacia abajo)", hint: "Cierra el anular: solo cuelgan índice y medio", test: (h) => soft(h.fingers.ring.pip + h.fingers.ring.dip, 140, 80) },
      notExtended("pinky"),
    ],
    pose: { index: [80, 25, 10], middle: [80, 25, 10], ring: CURL, pinky: CURL, spread: -6, thumb: { abd: -10, opp: 60, flex: [30, 10] }, rot: { pitch: 75 } },
  },
  {
    id: "Ñ",
    desc: "Forma de la <b>N</b> (índice y medio colgando hacia abajo) y <b>sacude la mano de lado a lado</b>.",
    checks: [pointing("down", "index"), pointing("down", "middle"), fingersStraight("index", "middle"), notExtended("pinky")],
    motion: { type: "shake", point: 0, label: "Movimiento: sacude la mano de lado a lado", hint: "Mueve la muñeca a izquierda y derecha un par de veces" },
    pose: { index: [80, 25, 10], middle: [80, 25, 10], ring: CURL, pinky: CURL, spread: -6, thumb: { abd: -10, opp: 60, flex: [30, 10] }, rot: { pitch: 75 } },
  },
  {
    id: "O",
    desc: "Todas las <b>puntas de los dedos tocan la punta del pulgar</b>, formando un <b>círculo</b>. Se ve de lado.",
    checks: [touching("thumb", "index"), touching("thumb", "middle"), fingersCurved("index", "middle")],
    pose: { index: [35, 70, 45], middle: [38, 72, 45], ring: [42, 75, 45], pinky: [48, 75, 45], thumb: { abd: -30, opp: 30, flex: [0, 0] }, rot: { yaw: 70 } },
  },
  {
    id: "P",
    desc: "Mano hacia abajo: <b>índice estirado apuntando abajo</b> y el <b>medio doblado tocando el índice</b>; anular y meñique cerrados.",
    checks: [
      extended("index"),
      pointing("down", "index"),
      tipNear("middle", 6, "Medio doblado sobre el índice", "Dobla el medio y apoya su punta sobre el índice", 0.45, 0.8),
      notExtended("ring"),
      notExtended("pinky"),
    ],
    pose: { index: EXT, middle: [0, 105, 80], ring: CURL, pinky: CURL, thumb: { abd: 30, opp: 20, flex: [0, 0] }, rot: { roll: 160, yaw: 20 } },
  },
  {
    id: "Q",
    desc: "Los cuatro dedos <b>rectos y juntos</b> con las <b>puntas unidas a la del pulgar</b>, como un pico, apuntando hacia arriba.",
    checks: [
      touching("thumb", "index"),
      touching("thumb", "middle"),
      fingersStraight("index", "middle"),
      handUpright,
      {
        label: "Puntas hacia arriba (no colgando)",
        hint: "Apunta el pico hacia arriba",
        test: (h) => soft(Math.abs(((h.fingerAngle("index") + 90 + 540) % 360) - 180), 75, 50),
      },
    ],
    pose: { index: [60, 60, 0], middle: [60, 60, 0], ring: [60, 60, 0], pinky: [60, 60, 0], spread: -6, thumb: { abd: -30, opp: 40, flex: [0, 0] }, rot: { yaw: 50 } },
  },
  {
    id: "R",
    desc: "<b>Índice y medio estirados y cruzados</b> (el medio sobre el índice); anular y meñique cerrados.",
    checks: [extended("index"), extended("middle"), crossed(), ...allCurled("ring", "pinky")],
    pose: { index: EXT, middle: EXT, ring: CURL, pinky: CURL, cross: true, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "S",
    desc: "<b>Índice estirado</b> (los demás cerrados) y <b>dibuja una S</b> en el aire con la punta del índice.",
    checks: [extended("index"), ...allCurled("middle", "ring", "pinky")],
    motion: { type: "path", point: 8, template: S_PATH, minLength: 1.6, label: "Movimiento: dibuja una S con el índice", hint: "Traza una S de arriba hacia abajo" },
    pose: { index: EXT, middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: -5, opp: 55, flex: [30, 20] }, rot: { roll: 15 } },
  },
  {
    id: "T",
    desc: "<b>Medio, anular y meñique estirados</b> hacia arriba; el <b>índice recto pero doblado en el nudillo</b> (horizontal) tocando la punta del pulgar.",
    checks: [extended("middle"), extended("ring"), extended("pinky"), flatBent("index"), tipNear("thumb", 8, "Pulgar toca la punta del índice", "Junta la punta del pulgar con la del índice", 0.4, 0.7)],
    pose: { index: [80, 5, 5], middle: EXT, ring: EXT, pinky: EXT, thumb: { abd: 15, opp: 45, flex: [10, 10] }, rot: { yaw: 35 } },
  },
  {
    id: "U",
    desc: "<b>Índice y meñique estirados</b> (como unos cuernos); medio y anular cerrados con el pulgar encima.",
    checks: [extended("index"), extended("pinky"), ...allCurled("middle", "ring")],
    pose: { index: EXT, middle: CURL, ring: CURL, pinky: EXT, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "V",
    desc: "<b>Índice y medio estirados y separados</b> en forma de V; anular y meñique cerrados.",
    checks: [extended("index"), extended("middle"), spreadApart("index", "middle"), { label: "Índice y medio sin cruzar", hint: "No cruces los dedos: sepáralos en V", test: (h) => (h.crossed ? 0 : 1) }, knuckle("middle", true, "Medio recto hacia arriba", "Pon el medio recto hacia arriba, no inclinado hacia adelante"), ...allCurled("ring", "pinky")],
    pose: { index: EXT, middle: EXT, ring: CURL, pinky: CURL, spread: 15, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "W",
    desc: "<b>Índice, medio y anular estirados y separados</b>; el pulgar sujeta el meñique.",
    checks: [extended("index"), extended("middle"), extended("ring"), curled("pinky"), spreadApart("index", "middle")],
    pose: { index: EXT, middle: EXT, ring: EXT, pinky: CURL, spread: 10, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
  {
    id: "X",
    desc: "<b>Índice levantado y doblado como un gancho</b>; los demás dedos cerrados.",
    checks: [hooked("index"), knuckle("index", true, "Índice levantado", "Levanta el índice desde el nudillo y dóblalo en gancho"), ...allCurled("middle", "ring", "pinky"), knuckle("middle", false, "Medio, anular y meñique en puño", "Cierra en puño los otros dedos")],
    pose: { index: [15, 80, 60], middle: CURL, ring: CURL, pinky: CURL, thumb: { abd: -5, opp: 50, flex: [30, 20] }, rot: { yaw: 35 } },
  },
  {
    id: "Y",
    desc: "<b>Pulgar y meñique estirados</b> hacia los lados; los demás dedos cerrados.",
    checks: [extended("pinky"), extended("thumb"), thumbOut(), ...allCurled("index", "middle", "ring")],
    pose: { index: CURL, middle: CURL, ring: CURL, pinky: [0, 0, 0], spread: 10, thumb: { abd: 75, opp: 0, flex: [0, 0] } },
  },
  {
    id: "Z",
    desc: "<b>Índice y medio estirados y juntos</b> y <b>dibuja una Z</b>: a la derecha, en diagonal hacia abajo y otra vez a la derecha.",
    checks: [extended("index"), extended("middle"), ...allCurled("ring", "pinky")],
    motion: { type: "path", point: 8, template: Z_PATH, minLength: 2.0, label: "Movimiento: dibuja una Z", hint: "Derecha → diagonal abajo a la izquierda → derecha" },
    pose: { index: EXT, middle: EXT, ring: CURL, pinky: CURL, spread: -6, thumb: { abd: -10, opp: 60, flex: [35, 25] } },
  },
];

// Palabras para deletrear (sin tildes; la Ñ sí existe en el alfabeto).
export const WORDS = [
  "HOLA", "CASA", "SOL", "LUNA", "MAMA", "PAPA", "AMIGO", "GATO", "PERRO", "AGUA",
  "COLOMBIA", "BOGOTA", "CALI", "CAFE", "FELIZ", "LIBRO", "MESA", "NIÑO", "AÑO", "QUESO",
  "KIWI", "TAZA", "VIDA", "PAZ", "JUEGO", "ZAPATO", "FLOR", "ARBOL", "MANO", "SEÑAS",
  "XILOFONO", "YUCA", "AREPA", "BUÑUELO", "GRACIAS", "TIEMPO", "WAFFLE", "HUEVO",
];
