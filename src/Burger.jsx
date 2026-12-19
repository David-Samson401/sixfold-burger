import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BOX_BG, HERO_BG, LAYERS } from "./content.js";
import { boxPose, clamp, cupPose, frame, OPEN, packed, pose } from "./choreography.js";
import { frontMark, printed, tableTop } from "./props.js";
import { backdrop, embers, softboxes, splash, spread, studio } from "./surface.js";

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);   // on a slow device, catch up with the scroll instead of falling behind it
const NAMES = ["BunTop", "Lettuce", "Tomato", "Cheese", "Patty", "BunBottom"];
const BACKGROUNDS = [HERO_BG, ...LAYERS.map((l) => l.bg), HERO_BG, BOX_BG, BOX_BG];
const WAIT = 0.5, BURST = 1.7;   // seconds the burger stays whole, and how long it takes to burst open

export default function Burger({ onReady, onFail }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current, page = document.documentElement;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" }); }
    catch { onFail(); return; }
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
    camera.position.z = 11;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(softboxes(), 0.02);
    scene.environment = env.texture; scene.environmentIntensity = 0.62;
    const key = new THREE.DirectionalLight("#ffe6ca", 3.1);
    key.position.set(3.5, 7, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
    // a red edge light on one side and a warm one on the other lift the food off the dark
    const red = new THREE.DirectionalLight("#ff2a14", 3.6); red.position.set(-7, 1.5, -4);
    const warm = new THREE.DirectionalLight("#ffb274", 2.6); warm.position.set(7, 3, -5);
    const fill = new THREE.DirectionalLight("#ffd9c2", 0.4); fill.position.set(-3, 0, 8);
    const sparks = embers(), glow = backdrop(), tones = BACKGROUNDS.map((c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace));
    const bits = splash(), table = tableTop();
    scene.add(key, red, warm, fill, sparks, glow, bits);

    let sauce, cup, box, lid, opened = Infinity, spin = -0.35, last = 0;
    let layers = [], offsets = [], f = null, stops = [], alive = true;
    const state = { p: 0, px: 0, py: 0, drag: 0 };
    const toP = gsap.quickTo(state, "p", { duration: 0.55, ease: "power2.out" });
    const toX = gsap.quickTo(state, "px", { duration: 0.7, ease: "power3.out" });
    const toY = gsap.quickTo(state, "py", { duration: 0.7, ease: "power3.out" });
    const toDrag = gsap.quickTo(state, "drag", { duration: 0.6, ease: "power3.out" });

    // the scroll position at which each section is centred
    const measure = () => {
      const vh = window.innerHeight, w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3.6e6 / (w * h))));   // very large screens draw slightly fewer pixels, to stay smooth
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const V = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
      const text = document.querySelector(".hero-text");
      f = frame(V, V * camera.aspect, (topOf(text) + text.offsetHeight) / h, document.querySelector(".layer").offsetHeight / h);
      stops = [0, ...LAYERS.map((l) => { const el = document.getElementById(l.id); return topOf(el) + el.offsetHeight / 2 - vh / 2; }), topOf(document.getElementById("whole"))];
      stops.push(stops[7] + vh * 0.85, stops[7] + vh * 1.5);
    };
    const progress = () => {
      const y = window.scrollY; let k = 0;
      while (k < stops.length - 2 && y > stops[k + 1]) k++;
      return k + clamp((y - stops[k]) / (stops[k + 1] - stops[k]));
    };
    measure();
    const trigger = ScrollTrigger.create({ start: 0, end: "max", onRefresh: () => { measure(); toP(progress()); }, onUpdate: () => toP(progress()) });

    const started = performance.now();
    const whole = document.querySelector("#whole h2").style, boxed = document.querySelector(".box-text").style;
    const draw = () => {
      const p = state.p, k = Math.min(8, Math.floor(p)), t = THREE.MathUtils.smoothstep(p - k, 0.15, 0.85), now = (performance.now() - started) / 1000;
      const u = glow.material.uniforms; u.tint.value.copy(tones[k]).lerp(tones[k + 1], t);
      whole.opacity = clamp((p - 6.6) / 0.2) * clamp((7.22 - p) / 0.14); boxed.opacity = clamp((p - (f.phone ? 7.56 : 7.36)) / 0.16);
      const side = (n) => (n === 0 ? f.hero.x : n === 7 ? 0 : n > 7 ? f.box.x : (n % 2 ? 1 : -1) * f.side.x) / f.W, high = (n) => (n === 0 ? f.hero.y : n >= 7 ? 0 : f.side.y) / f.V;
      u.at.value.set(side(k) + (side(k + 1) - side(k)) * t, high(k) + (high(k + 1) - high(k)) * t);
      u.size.value.set(canvas.width, canvas.height);
      // the menu slides over the scene; stop drawing once it is covered
      if (!layers.length || document.hidden || window.scrollY > stops[9] + window.innerHeight * 1.35) { last = now; return; }
      const turning = 1 - packed(p), since = now - opened - WAIT, open = clamp(since / BURST);
      spin += Math.min(0.1, now - last) * 0.22 * turning; last = now;
      layers.forEach(({ object }, i) => {
        const o = pose(i, p, offsets, f, open);
        object.visible = p > 7 || Math.abs(o.y) < f.V * 0.5 + o.s * 1.5;   // pieces off the screen cost nothing
        if (object.visible) place(object, o, spin + state.drag * turning);
      });

      const gone = clamp(p / 0.55), a = { x: f.open.x, y: f.open.y, s: f.open.s };
      bits.userData.place(a, since, gone, now);
      sauce.visible = open > 0 && gone < 1;
      if (sauce.visible) {
        const s = a.s * spread(open) * (1 + gone * 0.7);
        place(sauce, { x: a.x, y: a.y + 0.62 * a.s, z: 0, s, tilt: 0.24, roll: 0, yaw: 0, px: a.x, py: a.y, pz: 0, much: 1 }, spin + state.drag);
        sauce.scale.y *= 0.62; sauce.material.opacity = 1 - gone;
      }
      cup.visible = p > 6.4; box.visible = p > 6.98;
      if (cup.visible) place(cup, cupPose(p, f), 0);
      if (box.visible) { const o = boxPose(p, f); place(box, o, 0); lid.rotation.x = -o.lid * 1.88; }
      sparks.material.uniforms.time.value = now;
      sparks.material.uniforms.scale.value = canvas.height * 2;
      renderer.render(scene, camera);
    };
    // puts a thing where the choreography says, then leans it with the cursor about its own centre (or its stack's)
    const place = (object, o, extra) => {
      object.position.set(o.x, o.y, o.z); object.scale.setScalar(o.s); object.rotation.set(o.tilt, o.yaw + extra, o.roll, "XYZ");
      pivot.set(o.px, o.py, o.pz); lean.setFromEuler(euler.set(state.py * 0.32 * o.much, state.px * 0.95 * o.much, -state.px * 0.1 * o.much));
      object.position.sub(pivot).applyQuaternion(lean).add(pivot); object.quaternion.premultiply(lean);
    };
    const pivot = new THREE.Vector3(), lean = new THREE.Quaternion(), euler = new THREE.Euler();

    let touch = null;
    const move = (e) => {
      if (e.pointerType === "touch") {
        if (touch !== null) { toDrag(touch.drag + (e.clientX - touch.x) * 0.012); }
        return;
      }
      toX((e.clientX / window.innerWidth) * 2 - 1); toY((e.clientY / window.innerHeight) * 2 - 1);
    };
    const down = (e) => { if (e.pointerType === "touch") touch = { x: e.clientX, drag: state.drag }; };
    const up = () => { touch = null; };
    const leave = () => { toX(0); toY(0); };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    page.addEventListener("pointerleave", leave);
    const lost = (e) => { e.preventDefault(); onFail(); };
    canvas.addEventListener("webglcontextlost", lost);

    const draco = new DRACOLoader(), loader = new GLTFLoader().setDRACOLoader(draco), sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const font = document.fonts.load('800 100px "Sofia Sans Extra Condensed Variable"').catch(() => {});
    Promise.all([loader.loadAsync("./models/burger.glb"), loader.loadAsync("./models/props.glb"), font]).then(([food, props]) => {
      if (!alive) return;
      const made = {};
      for (const g of [food, props]) g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.material = made[o.material.name] ??= studio(o.material, sharp);
        o.castShadow = o.receiveShadow = o.material.name !== "Clear"; if (!o.castShadow) o.renderOrder = 2;
      });
      made.LidTop.map = printed("lid"); made.LidTop.color.set("#ffffff"); made.LidTop.roughness = 0.85; made.LidTop.normalScale.setScalar(0.35); made.Kraft.map = printed("sleeve", made.Kraft.map.image);
      const group = (root, names) => { const g = new THREE.Group(); g.add(...names.map((n) => root.getObjectByName(n))); scene.add(g); return g; };
      layers = NAMES.map((n) => { const inner = food.scene.getObjectByName(n), offset = inner.position.y; inner.position.set(0, 0, 0); return { object: group(food.scene, [n]), offset }; });
      offsets = layers.map((l) => l.offset);
      sauce = food.scene.getObjectByName("Sauce"); sauce.position.set(0, 0, 0); scene.add(sauce);
      cup = group(props.scene, ["Coffee", "Cream", "Caramel", "Sleeve", "Cup", "Dome"]);
      box = group(props.scene, ["BoxBase", "BoxLid", "BoxShelf", "BoxPaper"]); box.add(table, frontMark()); lid = box.getObjectByName("BoxLid");
      // prepare everything once, so nothing stutters when it first comes on screen
      for (const x of [sauce, cup, box]) x.visible = true;
      sauce.material.transparent = true; renderer.compile(scene, camera); renderer.render(scene, camera); for (const m of Object.values(made)) for (const x of [m.map, m.normalMap, m.roughnessMap]) if (x) renderer.initTexture(x);
      draw(); onReady();
      // the half second starts once the whole burger has really been on screen; arriving part-way down the page skips the opening
      if (state.p > 0.6) opened = -99; else requestAnimationFrame(() => requestAnimationFrame(() => { opened = (performance.now() - started) / 1000; }));

      // development only: renders the pictures in public/stills from this same scene
      if (import.meta.env.DEV) window.__still = (what) => {
        renderer.setPixelRatio(1); renderer.setSize(1000, 1000, false); camera.aspect = 1; camera.updateProjectionMatrix(); sparks.visible = glow.visible = false;
        state.px = state.py = 0; const boxOnly = what === "box", sq = { ...f, phone: false, box: { x: -0.1, y: -1.2, s: 0.8 } };
        const at = (o) => ({ roll: 0, yaw: 0, px: 0, py: 0, pz: 0, much: 0, ...o });
        layers.forEach(({ object, offset }, i) => {
          object.visible = typeof what === "string" || i === what;
          if (boxOnly) return place(object, pose(i, 8, offsets, sq), -0.35);
          const s = what === "open" ? 1.5 : 2, tilt = typeof what === "string" ? 0.24 : 0.78, y = what === "open" ? OPEN[i] * s : what === "burger" ? offset * s : 0;
          place(object, at({ x: 0, y: Math.cos(tilt) * y, z: Math.sin(tilt) * y, s, tilt }), -0.35);
        });
        sauce.visible = bits.visible = what === "open"; cup.visible = box.visible = boxOnly; sauce.material.opacity = 1;
        if (what === "open") { place(sauce, at({ x: 0, y: 0.85, z: 0, s: 1.4, tilt: 0.24 }), 0); sauce.scale.y *= 0.62; bits.userData.place({ x: 0, y: 0, s: 1.4 }, 9, 0, 0); }
        if (boxOnly) { place(cup, cupPose(8, sq), 0); place(box, boxPose(8, sq), 0); lid.rotation.x = -1.88; }
        renderer.render(scene, camera);
        const url = canvas.toDataURL("image/webp", 0.9);
        layers.forEach(({ object }) => { object.visible = true; }); sparks.visible = glow.visible = true; measure(); draw();
        return url;
      };
    }).catch((e) => { if (alive) { console.error(e); onFail(); } });
    gsap.ticker.add(draw);
    state.p = progress();
    document.fonts.ready.then(() => alive && ScrollTrigger.refresh());

    return () => {
      alive = false; gsap.ticker.remove(draw); trigger.kill(); gsap.killTweensOf(state);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      page.removeEventListener("pointerleave", leave); canvas.removeEventListener("webglcontextlost", lost);
      whole.opacity = boxed.opacity = "";
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const k of ["map", "normalMap", "roughnessMap"]) o.material[k]?.dispose(); o.material.dispose(); } });
      for (const o of [sparks, glow]) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } env.dispose(); pmrem.dispose(); draco.dispose(); renderer.dispose(); renderer.forceContextLoss();   // hand the graphics memory back at once
    };
  }, [onReady, onFail]);

  return <canvas ref={canvasRef} className="stage" aria-hidden="true" />;
}
