// Photographs the 3D scene for browsers that can't run 3D. Run it in the page of the dev server (it needs window.__scene).
// Each piece gets one sheet of frames that turns it once round while it tips towards you; the box gets a sheet of it being filled and shut.
import { LAYERS } from "/src/content.js";
import { boxPose, cupPose, OPEN, pose } from "/src/choreography.js";

export const TURN = 20, CUP_Y = -1.4, BOX_Y = -0.95;
// the scroll positions at which the box is photographed: the drop, then the lid
const span = (a, b, n) => Array.from({ length: n }, (_, i) => +(a + (b - a) * i / (n - 1)).toFixed(4));
export const BOX = [...span(7.5, 7.92, 10), ...span(8.07, 8.74, 15)];
const at = (o) => ({ x: 0, y: 0, z: 0, roll: 0, yaw: 0, px: 0, py: 0, pz: 0, much: 0, ...o });

export default async function render(save) {
  const k = window.__scene, { renderer, scene, camera, layers, offsets, sauce, bits, cup, box, lid } = k, gl = renderer.domElement, meta = {};
  k.stop(); k.sparks.visible = k.glow.visible = false; k.state.px = k.state.py = 0;
  const show = (...on) => { for (const o of [...layers.map((l) => l.object), sauce, bits, cup, box]) o.visible = on.includes(o); };
  const shoot = async (name, R, frames, draw, quality) => {
    renderer.setPixelRatio(1); renderer.setSize(R, R, false); camera.aspect = 1; camera.updateProjectionMatrix();
    const shots = []; let x0 = R, y0 = R, x1 = 0, y1 = 0;
    for (let i = 0; i < frames; i++) {
      draw(i); renderer.render(scene, camera);
      const c = document.createElement("canvas"); c.width = c.height = R; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(gl, 0, 0); shots.push(c);
      const d = g.getImageData(0, 0, R, R).data;
      for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) if (d[(y * R + x) * 4 + 3] > 4) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); const w = Math.min(R, x1 + 3) - x0, h = Math.min(R, y1 + 3) - y0, cols = Math.min(frames, Math.ceil(Math.sqrt(frames * h / w)));
    const sheet = document.createElement("canvas"); sheet.width = w * cols; sheet.height = h * Math.ceil(frames / cols); const g = sheet.getContext("2d");
    shots.forEach((c, i) => g.drawImage(c, x0, y0, w, h, (i % cols) * w, Math.floor(i / cols) * h, w, h));
    meta[name] = { R, x: x0, y: y0, w, h, cols, n: frames };
    await save(`${name}.webp`, await new Promise((r) => sheet.toBlob(r, "image/webp", quality)));
  };

  for (let i = 0; i < 6; i++) {
    show(layers[i].object);
    await shoot(LAYERS[i].id, 640, TURN, (j) => { const t = j / TURN; k.place(layers[i].object, at({ s: 2, tilt: 0.24 + 0.54 * t }), -0.35 + t * Math.PI * 2); }, 0.8);
  }
  // the published cup.webp was retouched afterwards: the dark inside of its clear dome was made see-through
  show(cup); await shoot("cup", 640, 1, () => k.place(cup, at({ y: CUP_Y, s: 1.4, tilt: 0.3 }), 0), 0.86);

  // the sauce is cut out where the open burger covers it, so it can simply be laid on top
  show(...layers.map((l) => l.object), sauce, bits);
  const hidden = new Set(); layers.forEach(({ object }) => object.traverse((o) => o.isMesh && hidden.add(o.material)));
  for (const m of hidden) m.colorWrite = false;
  await shoot("sauce", 1000, 1, () => {
    layers.forEach(({ object }, i) => k.place(object, at({ y: Math.cos(0.24) * OPEN[i] * 1.5, z: Math.sin(0.24) * OPEN[i] * 1.5, s: 1.5, tilt: 0.24 }), -0.35));
    k.place(sauce, at({ y: 0.62 * 1.5, s: 1.5, tilt: 0.24 }), -0.35); sauce.scale.y *= 0.62; sauce.material.opacity = 1; bits.userData.place({ x: 0, y: 0, s: 1.5 }, 9, 0, 0);
  }, 0.86);
  for (const m of hidden) m.colorWrite = true;

  const f = { V: 0, W: 0, phone: false, hero: at({ s: 1 }), open: at({ s: 1 }), whole: at({ s: 1 }), side: { x: 0, y: 0, s: 1 }, cup: at({ s: 1 }), box: { x: 0, y: BOX_Y, s: 0.7 }, pitch: 0 };
  const boxAt = (p) => { const o = boxPose(p, f); k.place(box, o, 0); lid.rotation.x = -o.lid * 1.88; };
  show(box); await shoot("box-empty", 960, 1, () => boxAt(BOX[0]), 0.86);
  show(...layers.map((l) => l.object), cup, box);
  await shoot("box", 960, BOX.length, (j) => { const p = BOX[j]; boxAt(p); k.place(cup, cupPose(p, f), 0); layers.forEach(({ object }, i) => k.place(object, pose(i, p, offsets, f), 0)); }, 0.82);
  // s is the size each thing was photographed at, cy how far above the middle of the picture its centre was
  const put = (n, s, cy = 0) => Object.assign(meta[n], { s, cy });
  for (const l of LAYERS) put(l.id, 2); put("cup", 1.4, CUP_Y); put("sauce", 1.5); put("box", 0.7, BOX_Y); put("box-empty", 0.7, BOX_Y);
  return { sheets: meta, offsets: offsets.map((o) => +o.toFixed(4)), box: BOX };
}
