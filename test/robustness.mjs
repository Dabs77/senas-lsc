// Robustez: pose de cada letra con ruido en articulaciones y orientación.
// Mide cuántas veces se acepta (sensibilidad) y cuántas otra letra estática también pasaría (confusión).
import { synthHand } from "../handmodel.js";
import { analyze } from "../hand.js";
import { evaluate } from "../rules.js";
import { LETTERS } from "../letters.js";

const N = 60;
const JOINT = 10;
const ROT = 15;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
const jitter = (arr) => arr.map((a) => Math.max(0, a + rnd() * JOINT));
const STATIC = LETTERS.filter((l) => !l.motion);

let totalOk = 0;
let totalConf = 0;
const rows = [];
for (const L of LETTERS) {
  let ok = 0;
  let conf = 0;
  const confWith = {};
  const failWhy = {};
  for (let i = 0; i < N; i++) {
    const p = structuredClone(L.pose);
    for (const f of ["index", "middle", "ring", "pinky"]) if (p[f]) p[f] = jitter(p[f]);
    if (p.thumb) p.thumb = { abd: p.thumb.abd + rnd() * JOINT, opp: p.thumb.opp + rnd() * JOINT, flex: jitter(p.thumb.flex ?? [0, 0]) };
    const r = p.rot ?? {};
    p.rot = { yaw: (r.yaw ?? 0) + rnd() * ROT, pitch: (r.pitch ?? 0) + rnd() * ROT, roll: (r.roll ?? 0) + rnd() * ROT };
    const s = synthHand(p, { hand: i % 2 ? "left" : "right" });
    const h = analyze(s.image, s.world, s.handedness);
    const ev = evaluate(L, h);
    if (ev.pass) ok++;
    else for (const c of ev.checks.filter((c) => !c.ok)) failWhy[c.label] = (failWhy[c.label] ?? 0) + 1;
    if (!L.motion) {
      const others = STATIC.filter((o) => o.id !== L.id && evaluate(o, h).pass).map((o) => o.id);
      if (others.length) conf++;
      for (const o of others) confWith[o] = (confWith[o] ?? 0) + 1;
    }
  }
  totalOk += ok;
  totalConf += conf;
  const c = Object.entries(confWith).map(([k, v]) => `${k}:${v}`).join(" ");
  const why = Object.entries(failWhy).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `«${k}» ${v}`).join(", ");
  rows.push(`${L.id.padEnd(2)} acepta ${String(Math.round((ok / N) * 100)).padStart(3)}%   confunde ${String(Math.round((conf / N) * 100)).padStart(3)}%  ${c}${why ? "   falla: " + why : ""}`);
}
console.log(rows.join("\n"));
console.log(`\nPromedio: acepta ${Math.round((totalOk / (N * LETTERS.length)) * 100)}%, confunde ${Math.round((totalConf / (N * STATIC.length)) * 100)}%`);
