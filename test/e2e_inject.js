// Se ejecuta dentro de la página (prueba E2E): reemplaza MediaPipe por la mano sintética
// que hace la letra objetivo, animando el movimiento si la letra lo tiene.
(async () => {
  const { synthHand } = await import("/handmodel.js");
  const { LETTERS } = await import("/letters.js");
  const BY = Object.fromEntries(LETTERS.map((l) => [l.id, l]));
  const aspect = 16 / 9;
  let cur = null, t0 = 0;
  const shift = (img, dxScreen, dy) => img.map((p) => ({ ...p, x: p.x - dxScreen / aspect, y: p.y + dy }));
  const along = (path, k, scale) => {
    const n = path.length - 1, f = Math.min(n, k * n), i = Math.min(n - 1, Math.floor(f)), u = f - i;
    return { x: (path[i].x + (path[i + 1].x - path[i].x) * u) * scale, y: (path[i].y + (path[i + 1].y - path[i].y) * u) * scale };
  };
  window.__lscTestDetect = (now) => {
    const id = document.querySelector("#targetLetter").textContent;
    if (id !== cur) { cur = id; t0 = now; }
    const L = BY[id];
    const t = (now - t0) / 1000;
    let pose = structuredClone(L.pose);
    let dx = 0, dy = 0;
    const mo = L.motion;
    if (mo?.type === "transition" && id === "G") pose.index = t < 0.6 ? [0, 0, 0] : L.pose.index;
    if (mo?.type === "transition" && id === "H") pose.rot = { roll: t < 0.6 ? 0 : Math.min(55, (t - 0.6) * 150) };
    if (mo?.type === "shake") dx = Math.sin(t * 10) * 0.12;
    if (mo?.type === "path") {
      const k = Math.min(1, t / 1.2);
      const pts = mo.template;
      const p = along(pts, k, 0.3);
      dx = p.x - pts[0].x * 0.3; dy = p.y - pts[0].y * 0.3;
    }
    const s = synthHand(pose, { hand: "right", aspect });
    return { landmarks: [shift(s.image, dx, dy)], worldLandmarks: [s.world] };
  };
  return "ok";
})();
