// Aprende LSC — enseña y evalúa el alfabeto dactilológico colombiano con hand tracking.
import {
  HandLandmarker,
  FilesetResolver,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { analyze, FINGER_NAMES } from "./hand.js";
import { evaluate } from "./rules.js";
import { Trail, matchTrail, History, matchTransition, matchShake } from "./motion.js";
import { LETTERS, WORDS } from "./letters.js";
import { drawReference } from "./handmodel.js";
import { PHOTOS, INSOR_PAGE, VIDEO_PAGE, VIDEO_TIMES, videoEmbedUrl } from "./refs.js";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const HOLD_MS = 800; // tiempo sosteniendo la seña correcta para darla por buena
const EXAM_LETTERS = 10;
const EXAM_SECONDS = 12;
const SAMPLES_PER_RECORDING = 25;

const $ = (s) => document.querySelector(s);
const video = $("#video");
const overlay = $("#overlay");
const octx = overlay.getContext("2d");
const BY_ID = Object.fromEntries(LETTERS.map((l) => [l.id, l]));

// ---------------------------------------------------------------- Persistencia
const store = {
  get(key, def) {
    try {
      return JSON.parse(localStorage.getItem(`lsc.${key}`)) ?? def;
    } catch {
      return def;
    }
  },
  set(key, v) {
    localStorage.setItem(`lsc.${key}`, JSON.stringify(v));
  },
};

const progress = store.get("progress", {}); // { A: { ok: 3, tries: 4 } }
let samples = store.get("samples", {}); // { A: [ {vec, pts} ] }

// ---------------------------------------------------------------- Estado
const S = {
  mode: "learn",
  target: LETTERS[0].id,
  handPref: store.get("hand", "right"),
  holdStart: 0,
  lockedUntil: 0,
  trail: new Trail(1800),
  history: new History(2000),
  lastH: null,
  recording: 0,
  practice: { streak: 0, best: store.get("bestStreak", 0), done: 0 },
  spell: { word: "", idx: 0 },
  exam: null,
};

// ---------------------------------------------------------------- Vector de rasgos (para tus referencias grabadas)
function featureVector(h) {
  const v = [];
  for (const f of FINGER_NAMES) v.push(h.fingers[f].mcp / 90, h.fingers[f].pip / 90, h.fingers[f].dip / 90);
  v.push(h.thumb.tip.side, h.thumb.tip.up, h.thumb.tip.out, h.facingCam);
  v.push(h.touch(4, 8), h.touch(4, 12), h.touch(8, 12));
  v.push(h.spread.indexMiddle / 30, h.spread.middleRing / 30, h.spread.ringPinky / 30);
  const a = (h.handAngle * Math.PI) / 180;
  v.push(Math.cos(a) * (h.hand === "left" ? -1 : 1), Math.sin(a));
  return v;
}

const vdist = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length);

// Puntaje de parecido con las muestras grabadas de una letra (1 = igual).
function sampleScore(id, vec) {
  const list = samples[id];
  if (!list || !list.length) return null;
  const d = Math.min(...list.map((s) => vdist(s.vec, vec)));
  return Math.max(0, Math.min(1, (0.32 - d) / 0.2));
}

// ---------------------------------------------------------------- Evaluación de una letra
function evalLetter(letter, h, vec) {
  const r = evaluate(letter, h);
  const checks = [...r.checks];
  let { score, pass } = r;

  if (letter.motion) {
    const m = motionScore(letter.motion, h);
    checks.push({ label: letter.motion.label, hint: letter.motion.hint, score: m, ok: m >= 0.5 });
    score = (score * (checks.length - 1) + m) / checks.length;
    pass = pass && m >= 0.5;
  }

  // Si grabaste referencias, cuentan como una condición más.
  const ref = sampleScore(letter.id, vec);
  if (ref !== null) {
    checks.push({ label: "Se parece a tu referencia grabada", hint: "Compárala con cómo la grabaste", score: ref, ok: ref >= 0.5 });
    score = (score * (checks.length - 1) + ref) / checks.length;
    pass = r.checks.every((c) => c.ok) && (letter.motion ? checks.at(-2).ok : true) && score >= 0.7;
  }
  return { score, checks, pass };
}

function motionScore(mo, h) {
  if (mo.type === "transition") return matchTransition(S.history, mo.from, mo.to);
  if (mo.type === "shake") return matchShake(S.history, mo.point);
  const opts = { minLength: mo.minLength ?? 1.2, palm: h.palmScreen };
  const m = matchTrail(S.trail, mo.template, { ...opts, mirror: h.hand === "left" });
  // Con la mano izquierda se acepta también el trazo sin espejo (hay personas que escriben igual con ambas).
  return h.hand === "left" ? Math.max(m, matchTrail(S.trail, mo.template, opts)) : m;
}

function detectLetter(h, vec) {
  let best = null;
  for (const l of LETTERS) {
    if (l.motion) continue; // las letras con movimiento solo se evalúan cuando son el objetivo
    const r = evalLetter(l, h, vec);
    if (!best || r.score > best.score) best = { id: l.id, ...r };
  }
  return best && best.score > 0.6 ? best : null;
}

// ---------------------------------------------------------------- UI: objetivo y verificación
const ringFg = $("#ringFg");
const RING_LEN = 2 * Math.PI * 52;

function setTarget(id) {
  S.target = id;
  S.holdStart = 0;
  S.trail.clear();
  S.history.clear();
  const l = BY_ID[id];
  $("#targetLetter").textContent = l.id;
  updateRef();
  $("#targetDesc").innerHTML = l.desc + (l.motion ? ` <b>Lleva movimiento.</b>` : "");
  $("#recLetter").textContent = l.id;
  updateRecCount();
  document.querySelectorAll("#alphabet button").forEach((b) => b.classList.toggle("sel", b.dataset.id === id));
}

// ---------------------------------------------------------------- Referencia: foto INSOR, video o mano 3D
const REF = { tab: store.get("refTab", "photo"), mirror: null };

function updateRef() {
  const id = S.target;
  const l = BY_ID[id];
  const img = $("#refImg");
  const vid = $("#refVideo");
  const cv = $("#refCanvas");
  if (REF.mirror === null) REF.mirror = store.get("refMirror", S.handPref === "right");
  $("#mirrorRef").checked = REF.mirror;
  document.querySelectorAll("#refTabs button").forEach((b) => b.classList.toggle("active", b.dataset.ref === REF.tab));
  for (const el of [img, vid, cv]) el.classList.remove("show");
  $("#refTabs .mirror").style.visibility = REF.tab === "video" ? "hidden" : "";

  const fm = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  if (REF.tab === "video") {
    const src = videoEmbedUrl(id);
    if (vid.dataset.src !== src) {
      vid.src = src;
      vid.dataset.src = src;
    }
    vid.classList.add("show");
    const [a, b] = VIDEO_TIMES[id];
    $("#refCredit").innerHTML = `Video: <a href="${VIDEO_PAGE}&t=${a}s" target="_blank" rel="noopener">SEÑANTES en YouTube</a> · letra ${id} (${fm(a)}–${fm(b)})`;
    return;
  }
  // fuera de la pestaña de video, detenerlo
  if (vid.dataset.src) {
    vid.src = "about:blank";
    vid.dataset.src = "";
  }
  if (REF.tab === "photo" && PHOTOS[id] && !REF.photoFailed) {
    img.src = PHOTOS[id];
    img.alt = `Letra ${id} en LSC`;
    img.classList.add("show");
    img.classList.toggle("flip", REF.mirror);
    $("#refCredit").innerHTML = `Foto: <a href="${INSOR_PAGE}" target="_blank" rel="noopener">INSOR · Diccionario de LSC</a>${REF.mirror ? " · vista en espejo, como tu cámara" : " · vista de frente, como te ve otra persona"}`;
    return;
  }
  drawReference(cv.getContext("2d"), l.pose, cv.width, cv.height, S.handPref);
  cv.classList.add("show");
  cv.classList.toggle("flip", !REF.mirror); // el dibujo ya está en espejo
  $("#refCredit").innerHTML = REF.photoFailed && REF.tab === "photo"
    ? "No se pudo cargar la foto del INSOR; mostrando la ilustración de la app."
    : "Ilustración generada por la app (esquema aproximado).";
}

function setupRef() {
  document.querySelectorAll("#refTabs button").forEach((b) =>
    b.addEventListener("click", () => {
      REF.tab = b.dataset.ref;
      store.set("refTab", REF.tab);
      updateRef();
    }),
  );
  $("#mirrorRef").addEventListener("change", (e) => {
    REF.mirror = e.target.checked;
    store.set("refMirror", REF.mirror);
    updateRef();
  });
  $("#refImg").addEventListener("error", () => {
    REF.photoFailed = true;
    updateRef();
  });
}

function renderChecks(r) {
  $("#checks").innerHTML = r.checks
    .map(
      (c) =>
        `<li class="${c.ok ? "ok" : "bad"}"><span class="ic">${c.ok ? "✅" : "❌"}</span><span>${c.label}<span class="hint">👉 ${c.hint}</span></span></li>`,
    )
    .join("");
  const pct = Math.round(r.score * 100);
  ringFg.style.strokeDashoffset = `${RING_LEN * (1 - r.score)}`;
  ringFg.style.stroke = r.pass ? "var(--ok)" : r.score > 0.6 ? "var(--warn)" : "var(--accent)";
  $("#scoreTxt").textContent = `${pct}%`;
}

function clearChecks(msg) {
  $("#checks").innerHTML = `<li><span class="ic">✋</span><span>${msg}</span></li>`;
  ringFg.style.strokeDashoffset = `${RING_LEN}`;
  $("#scoreTxt").textContent = "–";
  $("#holdBar").style.width = "0";
}

function flash(text, kind) {
  const el = $("#flash");
  el.textContent = text;
  el.className = `show ${kind}`;
  setTimeout(() => (el.className = ""), 650);
}

// ---------------------------------------------------------------- Alfabeto y progreso
function stars(id) {
  const ok = progress[id]?.ok ?? 0;
  return ok >= 5 ? "★★★" : ok >= 3 ? "★★" : ok >= 1 ? "★" : "";
}

function buildAlphabet() {
  const el = $("#alphabet");
  el.innerHTML = "";
  for (const l of LETTERS) {
    const b = document.createElement("button");
    b.dataset.id = l.id;
    b.className = l.motion ? "dyn" : "";
    b.innerHTML = `${l.id}<span class="stars">${stars(l.id)}</span>`;
    b.title = l.motion ? `${l.id} (con movimiento)` : l.id;
    b.addEventListener("click", () => {
      if (S.mode === "exam" && S.exam?.running) return;
      if (S.mode !== "learn" && S.mode !== "lab") setMode("learn");
      setTarget(l.id);
    });
    el.appendChild(b);
  }
  const learned = LETTERS.filter((l) => (progress[l.id]?.ok ?? 0) > 0).length;
  $("#progressTxt").textContent = `${learned}/${LETTERS.length} logradas`;
  document.querySelectorAll("#alphabet button").forEach((b) => b.classList.toggle("sel", b.dataset.id === S.target));
}

function recordSuccess(id) {
  progress[id] = progress[id] ?? { ok: 0 };
  progress[id].ok++;
  store.set("progress", progress);
  buildAlphabet();
}

// ---------------------------------------------------------------- Modos
const MODE_HEAD = {
  learn: "Aprender · elige una letra en el alfabeto",
  practice: "Practicar · letras al azar (más seguido las que te cuestan)",
  spell: "Deletrear · haz cada letra de la palabra",
  exam: `Examen · ${EXAM_LETTERS} letras, ${EXAM_SECONDS} s cada una`,
  lab: "Laboratorio · mira qué detecta el programa y graba tus referencias",
};

function setMode(mode) {
  S.mode = mode;
  S.exam = null;
  document.body.classList.toggle("exam", mode === "exam"); // en el examen no se muestra la respuesta
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("#modeHead").textContent = MODE_HEAD[mode];
  $("#labCard").classList.toggle("hidden", mode !== "lab");
  $("#alphabetCard").classList.toggle("hidden", mode === "exam");
  const body = $("#modeBody");
  body.innerHTML = "";

  if (mode === "learn" || mode === "lab") setTarget(S.target);
  if (mode === "practice") {
    body.innerHTML = `<div class="stat"><span>Racha</span><b id="streak">0</b></div>
      <div class="stat"><span>Mejor racha</span><b id="bestStreak">${S.practice.best}</b></div>
      <div class="row"><button class="btn ghost" id="skipBtn">Saltar ⏭</button></div>`;
    $("#skipBtn").onclick = () => {
      S.practice.streak = 0;
      $("#streak").textContent = "0";
      nextPractice();
    };
    nextPractice();
  }
  if (mode === "spell") {
    body.innerHTML = `<div class="word" id="word"></div><div class="row"><button class="btn ghost" id="newWord">Otra palabra 🔀</button></div>`;
    $("#newWord").onclick = nextWord;
    nextWord();
  }
  if (mode === "exam") renderExamIntro();
}

function nextPractice() {
  // Más probabilidad para las letras con menos aciertos.
  const pool = LETTERS.filter((l) => l.id !== S.target);
  const weights = pool.map((l) => 1 / (1 + (progress[l.id]?.ok ?? 0)));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  let pick = pool[0];
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      pick = pool[i];
      break;
    }
  }
  setTarget(pick.id);
}

function nextWord() {
  let w;
  do w = WORDS[Math.floor(Math.random() * WORDS.length)];
  while (w === S.spell.word && WORDS.length > 1);
  S.spell = { word: w, idx: 0 };
  renderWord();
  setTarget(splitWord(w)[0]);
}

// Separa la palabra en letras del alfabeto (respeta dígrafos como LL o RR si existen en LETTERS).
function splitWord(w) {
  const out = [];
  for (let i = 0; i < w.length; i++) {
    const two = w.slice(i, i + 2);
    if (two.length === 2 && BY_ID[two]) {
      out.push(two);
      i++;
    } else out.push(w[i]);
  }
  return out;
}

function renderWord() {
  const letters = splitWord(S.spell.word);
  $("#word").innerHTML = letters
    .map((c, i) => `<span class="${i < S.spell.idx ? "done" : i === S.spell.idx ? "cur" : ""}">${c}</span>`)
    .join("");
}

// ---------------------------------------------------------------- Examen
function renderExamIntro() {
  const hist = store.get("exams", []);
  const last = hist.slice(-3).reverse();
  $("#modeBody").innerHTML = `<p class="muted">Te pediré ${EXAM_LETTERS} letras al azar. Tienes ${EXAM_SECONDS} segundos para cada una. Al final verás tu nota de 0 a 5.</p>
    <div class="row"><button class="btn" id="examStart">Empezar examen</button></div>
    ${last.length ? `<div class="cardTitle">Últimos resultados</div>${last.map((e) => `<div class="stat"><span>${new Date(e.date).toLocaleString()}</span><b>${e.grade.toFixed(1)}</b></div>`).join("")}` : ""}`;
  $("#examStart").onclick = startExam;
  clearChecks("Pulsa «Empezar examen» cuando estés listo");
}

function startExam() {
  const pool = [...LETTERS].sort(() => Math.random() - 0.5).slice(0, EXAM_LETTERS);
  S.exam = { running: true, items: pool.map((l) => ({ id: l.id, ok: false, time: null, best: 0 })), i: 0, t0: performance.now() };
  examStep();
}

function examStep() {
  const ex = S.exam;
  if (ex.i >= ex.items.length) return finishExam();
  ex.t0 = performance.now();
  setTarget(ex.items[ex.i].id);
  $("#modeBody").innerHTML = `<div class="stat"><span>Letra</span><b>${ex.i + 1} / ${ex.items.length}</b></div><div class="timer"><i id="examTimer"></i></div>`;
}

function examTick(now) {
  const ex = S.exam;
  if (!ex?.running) return;
  const left = 1 - (now - ex.t0) / (EXAM_SECONDS * 1000);
  const bar = $("#examTimer");
  if (bar) bar.style.width = `${Math.max(0, left) * 100}%`;
  if (left <= 0) {
    flash(ex.items[ex.i].id, "bad");
    ex.i++;
    examStep();
  }
}

function finishExam() {
  const ex = S.exam;
  ex.running = false;
  const okCount = ex.items.filter((x) => x.ok).length;
  const grade = (okCount / ex.items.length) * 5;
  const hist = store.get("exams", []);
  hist.push({ date: Date.now(), grade, items: ex.items });
  store.set("exams", hist.slice(-30));
  const msg = grade >= 4.5 ? "¡Excelente! 🏆" : grade >= 3.5 ? "¡Muy bien! 👏" : grade >= 3 ? "Aprobado 👍" : "A seguir practicando 💪";
  $("#modeBody").innerHTML = `<div class="result">
      <div class="grade">${grade.toFixed(1)}</div><div>${msg} · ${okCount} de ${ex.items.length}</div>
      <table>${ex.items
        .map((x) => `<tr><td><b>${x.id}</b></td><td>${x.ok ? `✅ ${(x.time / 1000).toFixed(1)} s` : `❌ mejor intento ${Math.round(x.best * 100)}%`}</td></tr>`)
        .join("")}</table>
      <div class="row center"><button class="btn" id="examAgain">Repetir examen</button></div>
    </div>`;
  $("#examAgain").onclick = startExam;
  clearChecks("Examen terminado");
  const failed = ex.items.filter((x) => !x.ok).map((x) => x.id);
  if (failed.length) $("#modeHead").textContent = `Repasa: ${failed.join(", ")}`;
}

// ---------------------------------------------------------------- Al lograr la seña
function onSuccess(now) {
  const id = S.target;
  recordSuccess(id);
  flash("✓", "ok");
  S.lockedUntil = now + 700;
  S.holdStart = 0;
  S.trail.clear();
  S.history.clear();

  if (S.mode === "learn") {
    const i = LETTERS.findIndex((l) => l.id === id);
    setTimeout(() => S.mode === "learn" && S.target === id && setTarget(LETTERS[(i + 1) % LETTERS.length].id), 900);
  } else if (S.mode === "practice") {
    S.practice.streak++;
    if (S.practice.streak > S.practice.best) {
      S.practice.best = S.practice.streak;
      store.set("bestStreak", S.practice.best);
    }
    $("#streak").textContent = S.practice.streak;
    $("#bestStreak").textContent = S.practice.best;
    setTimeout(nextPractice, 500);
  } else if (S.mode === "spell") {
    S.spell.idx++;
    const letters = splitWord(S.spell.word);
    renderWord();
    if (S.spell.idx >= letters.length) {
      setTimeout(() => flash(S.spell.word, "ok"), 300);
      setTimeout(nextWord, 1400);
    } else setTarget(letters[S.spell.idx]);
  } else if (S.mode === "exam" && S.exam?.running) {
    const it = S.exam.items[S.exam.i];
    it.ok = true;
    it.time = now - S.exam.t0;
    S.exam.i++;
    setTimeout(examStep, 400);
  }
}

// ---------------------------------------------------------------- Dibujo sobre el video
const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

function coverMap() {
  const W = overlay.clientWidth;
  const H = overlay.clientHeight;
  const s = Math.max(W / video.videoWidth, H / video.videoHeight);
  const dw = video.videoWidth * s;
  const dh = video.videoHeight * s;
  return (p) => ({ x: W - (p.x * dw + (W - dw) / 2), y: p.y * dh + (H - dh) / 2 });
}

function drawOverlay(lm, r) {
  const dpr = window.devicePixelRatio || 1;
  const W = overlay.clientWidth;
  const H = overlay.clientHeight;
  if (overlay.width !== Math.round(W * dpr)) {
    overlay.width = Math.round(W * dpr);
    overlay.height = Math.round(H * dpr);
  }
  octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  octx.clearRect(0, 0, W, H);
  if (!lm) return;
  const map = coverMap();
  const P = lm.map(map);
  const color = !r ? "#e5e7eb" : r.pass ? "#22c55e" : r.score > 0.6 ? "#f59e0b" : "#ef4444";

  // recorrido para letras con movimiento
  const l = BY_ID[S.target];
  if (l.motion?.type === "path" && S.trail.pts.length > 1) {
    octx.strokeStyle = "rgba(91,140,255,0.9)";
    octx.lineWidth = 5;
    octx.lineCap = octx.lineJoin = "round";
    octx.beginPath();
    S.trail.pts.forEach((p, i) => {
      const q = map({ x: 1 - p.x / (video.videoWidth / video.videoHeight), y: p.y });
      i ? octx.lineTo(q.x, q.y) : octx.moveTo(q.x, q.y);
    });
    octx.stroke();
  }

  octx.strokeStyle = color;
  octx.lineWidth = 4;
  octx.lineCap = "round";
  octx.beginPath();
  for (const [a, b] of BONES) {
    octx.moveTo(P[a].x, P[a].y);
    octx.lineTo(P[b].x, P[b].y);
  }
  octx.stroke();
  for (const [i, p] of P.entries()) {
    octx.beginPath();
    octx.arc(p.x, p.y, [4, 8, 12, 16, 20].includes(i) ? 7 : 4.5, 0, Math.PI * 2);
    octx.fillStyle = "#fff";
    octx.fill();
    octx.lineWidth = 2;
    octx.strokeStyle = color;
    octx.stroke();
  }
}

// ---------------------------------------------------------------- Laboratorio
const FIN_ES = { thumb: "pulgar ", index: "índice ", middle: "medio  ", ring: "anular ", pinky: "meñique" };
const STATE_ES = { extended: "estirado", "flat-bent": "doblado en nudillo", curled: "cerrado", hooked: "en curva", bent: "doblado" };

function renderFeatures(h, det) {
  if (!h) {
    $("#features").textContent = "Sin mano";
    return;
  }
  const lines = [
    `Mano: ${h.hand === "right" ? "derecha" : "izquierda"}   palma: ${{ front: "hacia la cámara", back: "de espaldas", side: "de lado" }[h.facing]} (${h.facingCam.toFixed(2)})`,
    `Dirección de la mano: ${Math.round(h.handAngle)}°`,
    "",
    ...FINGER_NAMES.map((f) => {
      const g = h.fingers[f];
      return `${FIN_ES[f]}  nudillo ${String(Math.round(g.mcp)).padStart(3)}°  medio ${String(Math.round(g.pip)).padStart(3)}°  punta ${String(Math.round(g.dip)).padStart(3)}°  ${STATE_ES[g.state] ?? g.state}`;
    }),
    "",
    `Pulgar (lado ${h.thumb.tip.side.toFixed(2)}, alto ${h.thumb.tip.up.toFixed(2)}, adelante ${h.thumb.tip.out.toFixed(2)})`,
    `Distancia pulgar–índice ${h.touch(4, 8).toFixed(2)}  pulgar–medio ${h.touch(4, 12).toFixed(2)}`,
    `Apertura índice–medio ${Math.round(h.spread.indexMiddle)}°  cruzados: ${h.crossed ? "sí" : "no"}`,
    "",
    `Letra más parecida: ${det ? `${det.id} (${Math.round(det.score * 100)}%)` : "ninguna"}`,
  ];
  $("#features").textContent = lines.join("\n");
}

function updateRecCount() {
  const n = samples[S.target]?.length ?? 0;
  $("#recCount").textContent = n ? `${n} muestras de ${S.target}` : "sin muestras";
}

function setupLab() {
  $("#recBtn").onclick = () => {
    S.recording = SAMPLES_PER_RECORDING;
    $("#recBtn").disabled = true;
  };
  $("#exportBtn").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, samples })], { type: "application/json" }));
    a.download = "referencias-lsc.json";
    a.click();
  };
  $("#importFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      for (const [id, list] of Object.entries(data.samples ?? {})) {
        if (!BY_ID[id] || !Array.isArray(list)) continue;
        samples[id] = [...(samples[id] ?? []), ...list.filter((s) => Array.isArray(s.vec))];
      }
      store.set("samples", samples);
      updateRecCount();
    } catch (err) {
      alert(`No se pudo importar: ${err.message}`);
    }
    e.target.value = "";
  };
  $("#wipeBtn").onclick = () => {
    if (!confirm(`¿Borrar las muestras grabadas de ${S.target}?`)) return;
    delete samples[S.target];
    store.set("samples", samples);
    updateRecCount();
  };
}

// ---------------------------------------------------------------- Bucle principal
let landmarker = null;
let lastVideoTime = -1;
let lastFeatures = 0;

function loop(now) {
  requestAnimationFrame(loop);
  examTick(now);
  if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;

  // window.__lscTestDetect permite a las pruebas automáticas inyectar una mano sintética.
  const res = window.__lscTestDetect ? window.__lscTestDetect(now) : landmarker.detectForVideo(video, now);
  const lm = res.landmarks?.[0];
  const wl = res.worldLandmarks?.[0];
  if (!lm || !wl) {
    S.holdStart = 0;
    $("#detLetter").textContent = "–";
    $("#handInfo").textContent = "Muestra tu mano a la cámara";
    clearChecks("Muestra tu mano a la cámara, con buena luz");
    drawOverlay(null);
    if (S.mode === "lab" && now - lastFeatures > 200) renderFeatures(null);
    return;
  }

  const aspect = video.videoWidth / video.videoHeight;
  const h = analyze(lm, wl, S.handPref, aspect); // la mano que eligió el usuario (más fiable que adivinarla)
  // Tamaño de la palma en pantalla, para medir movimientos
  const a = h.screen(0);
  const b = h.screen(9);
  h.palmScreen = Math.hypot(a.x - b.x, a.y - b.y);
  const vec = featureVector(h);

  const letter = BY_ID[S.target];
  if (letter.motion?.type === "path") S.trail.push(h.screen(letter.motion.point), now);
  S.history.push({ t: now, h, palm: h.palmScreen });

  const r = evalLetter(letter, h, vec);
  const examIdle = S.mode === "exam" && !S.exam?.running;
  if (examIdle) clearChecks("Pulsa «Empezar examen» cuando estés listo");
  else renderChecks(r);

  if (S.exam?.running) {
    const it = S.exam.items[S.exam.i];
    if (it) it.best = Math.max(it.best, r.score);
  }

  const det = detectLetter(h, vec);
  $("#detLetter").textContent = det ? det.id : "?";
  $("#handInfo").textContent = `Mano ${h.hand === "right" ? "derecha" : "izquierda"} · palma ${{ front: "hacia la cámara", back: "de espaldas", side: "de lado" }[h.facing]}`;

  // Sostener la seña correcta
  if (!examIdle && now > S.lockedUntil && r.pass) {
    if (!S.holdStart) S.holdStart = now;
    const k = letter.motion ? 1 : Math.min(1, (now - S.holdStart) / HOLD_MS);
    $("#holdBar").style.width = `${k * 100}%`;
    if (k >= 1) onSuccess(now);
  } else {
    S.holdStart = 0;
    $("#holdBar").style.width = "0";
  }

  // Grabar referencias
  if (S.recording > 0) {
    samples[S.target] = samples[S.target] ?? [];
    samples[S.target].push({ vec: vec.map((x) => +x.toFixed(4)) });
    S.recording--;
    if (S.recording === 0) {
      store.set("samples", samples);
      $("#recBtn").disabled = false;
      updateRecCount();
      flash("⏺", "ok");
    }
  }

  drawOverlay(lm, examIdle ? null : r);
  if (S.mode === "lab" && now - lastFeatures > 150) {
    renderFeatures(h, det);
    lastFeatures = now;
  }
}

// ---------------------------------------------------------------- Arranque
async function createLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });
  try {
    return await HandLandmarker.createFromOptions(fileset, opts("GPU"));
  } catch (e) {
    console.warn("GPU no disponible, usando CPU", e);
    return HandLandmarker.createFromOptions(fileset, opts("CPU"));
  }
}

const ready = createLandmarker().then((l) => (landmarker = l));

async function start() {
  const btn = $("#startBtn");
  btn.disabled = true;
  btn.textContent = "Iniciando…";
  $("#error").textContent = "";
  S.handPref = $("#handPref").value;
  store.set("hand", S.handPref);
  REF.mirror = store.get("refMirror", S.handPref === "right");
  updateRef();
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: false,
    });
    await video.play();
    await ready;
    $("#start").classList.add("hidden");
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    $("#error").textContent =
      e.name === "NotAllowedError"
        ? "Permiso de cámara denegado. Habilítalo en el navegador y recarga."
        : e.name === "NotFoundError"
          ? "No se encontró ninguna cámara."
          : `Error: ${e.message}`;
    btn.disabled = false;
    btn.textContent = "Reintentar";
  }
}

document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("#handPref").value = S.handPref;
$("#startBtn").addEventListener("click", start);
buildAlphabet();
setupRef();
setupLab();
setMode("learn");
