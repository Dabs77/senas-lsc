// Seguimiento de trayectorias para las letras con movimiento.
// Guarda el recorrido reciente de un punto de la mano y lo compara con una plantilla.

export class Trail {
  constructor(windowMs = 1800) {
    this.windowMs = windowMs;
    this.pts = [];
  }
  push(p, t) {
    this.pts.push({ ...p, t });
    while (this.pts.length && t - this.pts[0].t > this.windowMs) this.pts.shift();
  }
  clear() {
    this.pts = [];
  }
}

function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

function resample(pts, n = 32) {
  const L = pathLength(pts);
  if (L === 0 || pts.length < 2) return null;
  const step = L / (n - 1);
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let acc = 0;
  let prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    let cur = pts[i];
    let d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    while (acc + d >= step && out.length < n) {
      const k = (step - acc) / d;
      const q = { x: prev.x + k * (cur.x - prev.x), y: prev.y + k * (cur.y - prev.y) };
      out.push(q);
      prev = q;
      d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      acc = 0;
    }
    acc += d;
    prev = cur;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out;
}

// Centra en el centroide y escala por el lado mayor de la caja (conserva la proporción).
function normalize(pts) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const cx = xs.reduce((a, b) => a + b, 0) / pts.length;
  const cy = ys.reduce((a, b) => a + b, 0) / pts.length;
  return pts.map((p) => ({ x: (p.x - cx) / s, y: (p.y - cy) / s }));
}

/**
 * Busca, dentro del recorrido reciente, el tramo final que mejor se parece a la plantilla.
 * @param trail      Trail con puntos en pantalla (x a la derecha, y hacia abajo, vista en espejo)
 * @param template   puntos de la plantilla en el mismo sistema
 * @param minLength  recorrido mínimo (en unidades de "tamaño de palma")
 * @param palm       tamaño de la palma en pantalla, para que no cuenten temblores
 * @param mirror     true para la mano izquierda (refleja la plantilla)
 * @returns 0–1
 */
export function matchTrail(trail, template, { minLength = 1.2, palm = 0.1, mirror = false } = {}) {
  const pts = trail.pts;
  if (pts.length < 8) return 0;
  const tpl = normalize(resample(mirror ? template.map((p) => ({ x: -p.x, y: p.y })) : template));
  let best = 0;
  // Prueba ventanas que terminan en el último punto y empiezan en distintos momentos.
  for (let start = 0; start < pts.length - 8; start += 2) {
    const seg = pts.slice(start);
    if (pathLength(seg) < minLength * palm) break;
    const r = resample(seg);
    if (!r) continue;
    const n = normalize(r);
    let d = 0;
    for (let i = 0; i < n.length; i++) d += Math.hypot(n[i].x - tpl[i].x, n[i].y - tpl[i].y);
    d /= n.length;
    best = Math.max(best, Math.max(0, Math.min(1, (0.32 - d) / (0.32 - 0.12))));
  }
  return best;
}

// ---------------------------------------------------------------- Historial de cuadros (para transiciones y sacudidas)
export class History {
  constructor(windowMs = 2000) {
    this.windowMs = windowMs;
    this.frames = [];
  }
  push(frame) {
    this.frames.push(frame);
    while (this.frames.length && frame.t - this.frames[0].t > this.windowMs) this.frames.shift();
  }
  clear() {
    this.frames = [];
  }
}

/**
 * Transición: primero la mano está en el estado "from" y después pasa al estado "to" (y sigue ahí).
 * @returns 0–1  (0.35 si solo se vio el estado inicial)
 */
export function matchTransition(history, from, to) {
  const fr = history.frames;
  if (fr.length < 4) return 0;
  const last = fr[fr.length - 1];
  let fromSeen = -1;
  for (let i = 0; i < fr.length; i++) {
    if (from(fr[i].h) >= 0.6) fromSeen = i;
    else if (fromSeen >= 0 && i > fromSeen && to(fr[i].h) >= 0.6 && to(last.h) >= 0.5) return 1;
  }
  return fromSeen >= 0 ? 0.35 : 0;
}

/**
 * Sacudida lateral: cuenta los cambios de sentido en x con una amplitud mínima (en tamaños de palma).
 * @returns 0–1  (1 con dos cambios de sentido o más)
 */
export function matchShake(history, point, { amplitude = 0.3 } = {}) {
  const fr = history.frames;
  if (fr.length < 6) return 0;
  const palm = fr[fr.length - 1].palm || 0.1;
  let dir = 0;
  let anchor = fr[0].h.screen(point).x;
  let reversals = 0;
  for (const f of fr) {
    const x = f.h.screen(point).x;
    if (dir === 0) {
      if (Math.abs(x - anchor) / palm >= amplitude) {
        dir = Math.sign(x - anchor);
        anchor = x;
      }
    } else if (dir === 1) {
      if (x > anchor) anchor = x;
      else if ((anchor - x) / palm >= amplitude) {
        reversals++;
        dir = -1;
        anchor = x;
      }
    } else if (x < anchor) anchor = x;
    else if ((x - anchor) / palm >= amplitude) {
      reversals++;
      dir = 1;
      anchor = x;
    }
  }
  return Math.min(1, reversals / 2);
}
