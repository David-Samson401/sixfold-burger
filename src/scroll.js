// Links the page's scroll position to the choreography. Shared by the 3D scene and the version without 3D.
import { BOX_BG, HERO_BG, LAYERS } from "./content.js";
import { clamp, frame } from "./choreography.js";

export const BACKGROUNDS = [HERO_BG, ...LAYERS.map((l) => l.bg), HERO_BG, BOX_BG, BOX_BG];
export const WAIT = 0.5, BURST = 1.7;   // seconds the burger stays whole, and how long it takes to burst open

// f: the scene's layout for a stage of w by h pixels, V units high. stops: the scroll position at which each section is centred.
export function measureStage(w, h, V) {
  const vh = window.innerHeight, topOf = (el) => el.getBoundingClientRect().top + window.scrollY, text = document.querySelector(".hero-text");
  const f = frame(V, V * w / h, (topOf(text) + text.offsetHeight) / h, document.querySelector(".layer").offsetHeight / h);
  const stops = [0, ...LAYERS.map((l) => { const el = document.getElementById(l.id); return topOf(el) + el.offsetHeight / 2 - vh / 2; }), topOf(document.getElementById("whole"))];
  stops.push(stops[7] + vh * 0.85, stops[7] + vh * 1.5);
  return { f, stops };
}
export function progressAt(stops) {
  const y = window.scrollY; let k = 0;
  while (k < stops.length - 2 && y > stops[k + 1]) k++;
  return k + clamp((y - stops[k]) / (stops[k + 1] - stops[k]));
}
// the two headings that appear over the end of the scene
export function fadeHeadings(p, phone) {
  document.querySelector("#whole h2").style.opacity = clamp((p - 6.6) / 0.2) * clamp((7.22 - p) / 0.14);
  document.querySelector(".box-text").style.opacity = clamp((p - (phone ? 7.56 : 7.36)) / 0.16);
}
export function clearHeadings() { for (const s of ["#whole h2", ".box-text"]) { const el = document.querySelector(s); if (el) el.style.opacity = ""; } }
// where the pool of light stands, as a share of the stage from its middle
export function lightAt(k, t, f) {
  const side = (n) => (n === 0 ? f.hero.x : n === 7 ? 0 : n > 7 ? f.box.x : (n % 2 ? 1 : -1) * f.side.x) / f.W, high = (n) => (n === 0 ? f.hero.y : n >= 7 ? 0 : f.side.y) / f.V;
  return [side(k) + (side(k + 1) - side(k)) * t, high(k) + (high(k + 1) - high(k)) * t];
}
