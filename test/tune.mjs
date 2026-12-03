// Busca ángulos de la mano sintética para que una letra cumpla sus contactos.
import { synthHand } from "../handmodel.js";
import { analyze } from "../hand.js";
import { evaluate } from "../rules.js";
import { LETTERS } from "../letters.js";

const id = process.argv[2];
const L = LETTERS.find((l) => l.id === id);
const fingerVar = process.argv[3]; // dedo extra a variar (opcional)
let best = null;
const range = (a, b, st) => Array.from({ length: Math.floor((b - a) / st) + 1 }, (_, i) => a + i * st);
const fingerOpts = fingerVar
  ? range(0, 90, 15).flatMap((m) => range(0, 110, 15).flatMap((p) => range(0, 80, 20).map((d) => [m, p, d])))
      .filter((v) => fingerVar !== "all" || v[1] + v[2] <= 60)
  : [null];
for (const fv of fingerOpts)
  for (const abd of range(-30, 60, 10))
    for (const opp of range(0, 90, 10))
      for (const f1 of range(0, 60, 10))
        for (const f2 of range(0, 60, 15)) {
          const pose = { ...L.pose, thumb: { abd, opp, flex: [f1, f2] } };
          if (fv && fingerVar === "all") for (const f of ["index", "middle", "ring", "pinky"]) pose[f] = fv;
          else if (fv) pose[fingerVar] = fv;
          const s = synthHand(pose);
          const h = analyze(s.image, s.world, s.handedness);
          const r = evaluate(L, h);
          const min = Math.min(...r.checks.map((c) => c.score));
          const val = r.score + min;
          if (!best || val > best.val) best = { val, score: r.score, min, thumb: pose.thumb, fv };
        }
console.log(id, JSON.stringify(best));
