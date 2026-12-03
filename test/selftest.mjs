// Autoprueba sin cámara: genera cada letra con la mano sintética y comprueba las reglas.
// Uso: node test/selftest.mjs
import { synthHand } from "../handmodel.js";
import { analyze } from "../hand.js";
import { evaluate } from "../rules.js";
import { LETTERS } from "../letters.js";

const STATIC = LETTERS.filter((l) => !l.motion);
let fails = 0;
for (const hand of ["right", "left"]) {
  console.log(`\n== Mano ${hand === "right" ? "derecha" : "izquierda"}`);
  for (const L of LETTERS) {
    const s = synthHand(L.pose, { hand });
    const h = analyze(s.image, s.world, s.handedness);
    const a = s.image[0], b = s.image[9];
    h.palmScreen = Math.hypot((a.x - b.x) * 16 / 9, a.y - b.y);
    const own = evaluate(L, h);
    const ranking = STATIC.map((o) => ({ id: o.id, ...evaluate(o, h) })).sort((x, y) => y.score - x.score);
    // Las letras con movimiento comparten forma con otra (J≈I, Ñ≈N, G≈X): las distingue el movimiento.
    const rivals = L.motion ? [] : ranking.filter((r) => r.id !== L.id && r.pass).map((r) => r.id);
    const bad = own.checks.filter((c) => !c.ok).map((c) => `${c.label} (${c.score.toFixed(2)})`);
    const ok = own.pass && rivals.length === 0;
    if (!ok) fails++;
    console.log(`${ok ? "✅" : "❌"} ${L.id.padEnd(2)} ${Math.round(own.score * 100)}%  mano=${h.hand} palma=${h.facing}${bad.length ? "  falla: " + bad.join("; ") : ""}${rivals.length ? "  también pasa: " + rivals.join(",") : ""}`);
  }
}
console.log(`\n${fails ? `❌ ${fails} problemas` : "✅ todo bien"}`);
process.exit(fails ? 1 : 0);
