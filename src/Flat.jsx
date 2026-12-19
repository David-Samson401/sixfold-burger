import { useEffect, useRef } from "react";
import { boxPose, burst, clamp, cupPose, pose } from "./choreography.js";
import { LAYERS } from "./content.js";
import { BACKGROUNDS, BURST, clearHeadings, fadeHeadings, lightAt, measureStage, progressAt, WAIT } from "./scroll.js";
import { box as BOX, offsets, sheets } from "./flat.json";

// The same scene for browsers that block 3D: photographs of the real models (made by tools/render-flat.js) moved by the same choreography.
const EYE = 11, V = 2 * EYE * Math.tan((14 * Math.PI) / 180);   // the 3D camera's distance, and the height it sees
const STILL = { R: 1000, x: 0, y: 0, w: 1000, h: 1000, cols: 1, n: 1, s: 2, cy: 0 };
const TINTS = BACKGROUNDS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const load = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };

export default function Flat({ onReady, onFail }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current, g = canvas.getContext("2d"), page = document.documentElement, art = {};
    const glow = document.createElement("canvas"), gg = glow.getContext("2d"); glow.width = glow.height = 192;
    let f, stops, w, h, unit, alive = true, id = 0, opened = Infinity, last = 0, p = 0, mx = 0, my = 0, tx = 0, ty = 0;

    const measure = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      const k = Math.min(window.devicePixelRatio, 2, Math.sqrt(2e6 / (w * h)));   // the processor draws this, so keep it light
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); unit = canvas.height / V;
      ({ f, stops } = measureStage(w, h, V));
    };

    // draws frame j of a sheet where the choreography says; the whole thing leans with the cursor about its stack's centre
    const put = (img, m, j, o, { alpha = 1, size = 1, bob = 0 } = {}) => {
      if (!img || alpha <= 0) return;
      const near = EYE / (EYE - o.z), lean = mx * 0.1 * o.much, dx = o.x - o.px, dy = o.y - o.py, c = Math.cos(lean), s = Math.sin(lean);
      const X = (o.px + dx * c + dy * s + mx * 0.07) * near, Y = (o.py + dy * c - dx * s - my * 0.05 + bob) * near, k = (o.s / m.s) * near * size * (canvas.height / m.R);
      const left = (m.x - m.R / 2) * k, top = (m.y - m.R / 2 + (m.cy * m.R) / V) * k, reach = Math.hypot(m.w, m.h) * k;
      const cx = canvas.width / 2 + X * unit, cy = canvas.height / 2 - Y * unit;
      if (cy < -reach || cy > canvas.height + reach || cx < -reach || cx > canvas.width + reach) return;
      g.globalAlpha = Math.min(1, alpha); g.setTransform(1, 0, 0, 1, cx, cy); g.rotate(lean - o.roll);
      g.drawImage(img, (j % m.cols) * m.w, Math.floor(j / m.cols) * m.h, m.w, m.h, left, top, m.w * k, m.h * k);
    };
    const light = () => {
      const k = Math.min(8, Math.floor(p)), t = smooth((p - k - 0.15) / 0.7), c = TINTS[k].map((v, i) => Math.round(v + (TINTS[k + 1][i] - v) * t)).join();
      const [x, y] = lightAt(k, t, f), r = 0.6 * Math.max(canvas.width, canvas.height), G = gg.createRadialGradient(96, 96, 0, 96, 96, 96);
      for (const [at, a] of [[0, 1], [0.24, 0.58], [0.52, 0.2], [0.88, 0]]) G.addColorStop(at, `rgba(${c},${a})`);
      gg.clearRect(0, 0, 192, 192); gg.fillStyle = G; gg.fillRect(0, 0, 192, 192);
      g.drawImage(glow, canvas.width * (0.5 + x) - r, canvas.height * (0.5 - y) - r, r * 2, r * 2);
    };

    const draw = (ms) => {
      id = requestAnimationFrame(draw);
      const now = ms / 1000, step = Math.min(0.1, now - last); last = now;
      const follow = (a, b, speed) => a + (b - a) * (1 - Math.exp(-step * speed));
      p = follow(p, progressAt(stops), 9); mx = follow(mx, tx, 6); my = follow(my, ty, 6);
      fadeHeadings(p, f.phone);
      if (document.hidden || window.scrollY > stops[9] + window.innerHeight * 1.35) return;   // the menu covers the scene
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, canvas.width, canvas.height);
      light();

      const open = clamp((now - opened - WAIT) / BURST), gone = clamp(p / 0.55), inBox = art.box && p >= BOX[0];
      const box = boxPose(p, f), air = (n) => Math.sin(now * 1.15 + n * 1.3) * 0.035;
      if (p > 6.98 && !inBox) put(art["box-empty"], sheets["box-empty"], 0, box);
      const fade = inBox ? 1 - clamp((p - BOX[0]) / 0.05) : 1;   // the pieces hand over to the photographs of the box being filled
      if (inBox) {
        let j = 0; while (j < BOX.length - 1 && p >= (BOX[j] + BOX[j + 1]) / 2) j++;
        // the photographs already show the box shrinking as it shuts
        put(art.box, sheets.box, j, { ...box, s: f.box.s });
      }
      if (fade > 0) {
        const calm = 1 - clamp((p - 6.6) / 0.3);
        for (let i = 5; i >= 0; i--) {
          const o = pose(i, p, offsets, f, open), name = LAYERS[i].id, m = sheets[name], j = Math.round(o.turn * m.n), bob = air(i * o.turn) * calm * open;
          if (j >= m.n) put(art[`${name}-still`], STILL, 0, o, { alpha: fade, bob }); else put(art[name], m, j, o, { alpha: fade, bob });
        }
        // one picture of the whole burger, with the shadows its pieces cast on each other, whenever it is closed
        const whole = { x: 0, y: 0, z: 0, roll: 0, much: 1 };
        if (open === 0 && p < 0.03) put(art.burger, STILL, 0, { ...whole, ...f.hero, px: f.hero.x, py: f.hero.y });
        else put(art.burger, STILL, 0, { ...whole, ...f.whole, px: f.whole.x, py: f.whole.y }, { alpha: smooth((p - 6.92) / 0.05) * smooth((7.06 - p) / 0.03) });
        if (open > 0) put(art.sauce, sheets.sauce, 0, { ...whole, ...f.open, px: f.open.x, py: f.open.y }, { alpha: (1 - gone) * clamp(open * 12), size: burst(open).out * (1 + gone * 0.7), bob: air(0) * open });
        if (p > 6.4) put(art.cup, sheets.cup, 0, cupPose(p, f), { alpha: fade });
      }
      g.globalAlpha = 1;
    };

    const move = (e) => { if (e.pointerType !== "touch") { tx = (e.clientX / window.innerWidth) * 2 - 1; ty = (e.clientY / window.innerHeight) * 2 - 1; } };
    const leave = () => { tx = ty = 0; };
    window.addEventListener("pointermove", move, { passive: true }); page.addEventListener("pointerleave", leave);
    measure(); p = progressAt(stops);
    const sized = new ResizeObserver(measure); sized.observe(canvas); sized.observe(document.querySelector("main"));

    const take = async (key, src) => { art[key] = await load(src); }, retry = (key, src) => take(key, src).catch(() => take(key, `${src}?again`));
    Promise.all([...LAYERS.flatMap(({ id: n }) => [retry(n, `./flat/${n}.webp`), retry(`${n}-still`, `./stills/${n}.webp`)]), retry("burger", "./stills/burger.webp"), retry("sauce", "./flat/sauce.webp")]).then(() => {
      if (!alive) return;
      id = requestAnimationFrame((ms) => { last = ms / 1000; opened = p > 0.6 ? -99 : last; draw(ms); onReady(); });
      return Promise.all(["cup", "box-empty", "box"].map((n) => retry(n, `./flat/${n}.webp`)));
    }).catch((e) => { if (alive) { console.error(e); onFail(); } });

    return () => {
      alive = false; cancelAnimationFrame(id); sized.disconnect(); clearHeadings();
      window.removeEventListener("pointermove", move); page.removeEventListener("pointerleave", leave);
    };
  }, [onReady, onFail]);

  return <canvas ref={canvasRef} className="stage" aria-hidden="true" />;
}
