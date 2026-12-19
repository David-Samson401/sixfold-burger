// Where everything is for a given scroll position. Pure maths, so scrolling up is an exact rewind.
// p: 0 = opening, 1 to 6 = one section per layer, 7 = whole burger again, 8 = packed in the box, 9 = lid shut.
const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

// V and W are the visible height and width of the scene in world units.
// textEnd is where the opening text ends, as a share of the screen height (phones only).
// pitch is the distance between two layers, as a share of the screen height: the same as between their texts.
export function frame(V, W, textEnd = 0.52, pitch = 0.72) {
  const phone = W < V * 0.95, room = Math.max(0.24, 0.98 - textEnd);
  return {
    V, W, phone, pitch: pitch * V,
    hero: phone ? { x: 0, y: V * (0.5 - textEnd - room / 2), s: Math.min(1.25, W * 0.37, room * V / 2.3) } : { x: W * 0.225, y: -V * 0.015, s: Math.min(1.72, W * 0.19) },
    open: phone ? { x: 0, y: V * (0.49 - textEnd - room / 2), s: Math.min(1, W * 0.33, room * V / 3.3) } : { x: W * 0.225, y: -V * 0.035, s: Math.min(1.36, W * 0.155) },
    whole: phone ? { x: 0, y: V * 0.06, s: Math.min(1.1, W * 0.34) } : { x: 0, y: -V * 0.05, s: Math.min(1.4, W * 0.2) },
    side: phone ? { x: W * 0.05, y: V * 0.19, s: Math.min(1.1, W * 0.34) } : { x: W * 0.225, y: 0, s: Math.min(1.5, W * 0.17) },
    cup: phone ? { x: W * 0.29, y: -V * 0.36, s: Math.min(0.7, W * 0.24) } : { x: W * 0.31, y: -V * 0.2, s: Math.min(1.15, W * 0.125) },
    box: phone ? { x: 0, y: V * 0.03, s: Math.min(0.75, W * 0.185) } : { x: W * 0.2, y: -V * 0.235, s: Math.min(0.96, W * 0.099) },
  };
}

const STACK_TILT = 0.24, SIDE_TILT = 0.78;
// how high each piece floats once the burger has burst open, in the same units as the model
export const OPEN = [1.14, 0.6, 0.27, -0.02, -0.52, -1.06];
// where the burst throws each piece before it settles: sideways, up, towards you, and how far it turns over
const THROW = [[-0.5, 0.26, 0.2, 0.75], [0.62, 0.28, -0.3, -0.45], [0.95, 0.1, 0.5, 0.6], [-0.55, 0.05, 0.5, -0.5], [0.55, -0.12, 0.2, 0.4], [-0.45, -0.22, 0.1, -0.6]];
const LEAD = 0.8;                  // how far they swing towards you, clear of the lid
const PACKED = [-0.98, 0.95, 0];   // the burger's place in the box
const SEAT = [1.45, 0.04, 0];      // the cup's
const HOVER = 1.9;                 // how far above its place each one waits before it drops
// the box as it stands once it has risen: the burger and cup head for this, so the box comes up underneath them
const arrived = (p, f) => boxPose(Math.max(p, 7.5), f);

const alone = (o, much = 0.36) => ({ roll: 0, ...o, px: o.x, py: o.y, pz: o.z, much });
function inStack(a, offset) {
  return { x: a.x, y: a.y + Math.cos(STACK_TILT) * offset * a.s, z: Math.sin(STACK_TILT) * offset * a.s, s: a.s, tilt: STACK_TILT, roll: 0, px: a.x, py: a.y, pz: 0, much: 1 };
}
function blend(a, b, t) { const o = {}; for (const k in a) if (k !== "yaw" && k !== "lid") o[k] = lerp(a[k], b[k], t); return o; }

export function boxPose(p, f) {
  const up = ease((p - 6.98) / 0.5), shut = ease((p - 8.12) / 0.6), b = f.box;
  return { x: b.x, y: b.y - (1 - up) * f.V * 1.15 + shut * f.V * (f.phone ? 0.03 : 0.15), z: 0, s: b.s * (1 - shut * 0.14), tilt: lerp(0.42, 0.98, shut), yaw: lerp(-0.5, -0.24, shut), lid: 1 - ease((p - 8.06) / 0.55), px: b.x, py: b.y, pz: 0, much: 0.3, roll: 0 };
}
function inBox(box, [x, y, z]) {
  const cy = Math.cos(box.yaw), sy = Math.sin(box.yaw), ct = Math.cos(box.tilt), st = Math.sin(box.tilt), x1 = x * cy + z * sy, z1 = z * cy - x * sy;
  return { x: box.x + x1 * box.s, y: box.y + (y * ct - z1 * st) * box.s, z: box.z + (y * st + z1 * ct) * box.s, s: box.s, tilt: box.tilt, roll: 0, px: box.px, py: box.py, pz: 0, much: box.much };
}
// how far the burger is into the box: it stops turning once it is there
export const packed = (p) => ease((p - 7.02) / 0.46);

// u: how far the opening burst has run, 0 to 1
export const burst = (u) => {
  const t = clamp(u / 0.5) - 1;
  return { out: u <= 0 ? 0 : 1 + 2.4 * t * t * t + 1.4 * t * t, loose: u < 0.26 ? 1 - (1 - clamp(u / 0.26)) ** 3 : 1 - ease((u - 0.26) / 0.74) };
};

export function pose(i, p, offsets, f, u = 1) {
  const dir = i % 2 ? -1 : 1;   // odd layers stand left of their text, even layers right

  // 1. the opening: whole, then burst, then floating apart in a column
  const { out, loose } = burst(u), k = clamp(out), a = { x: lerp(f.hero.x, f.open.x, k), y: lerp(f.hero.y, f.open.y, k), s: lerp(f.hero.s, f.open.s, k) };
  let o = inStack(a, lerp(offsets[i], OPEN[i], out)); const [tx, ty, tz, tr] = THROW[i], reach = f.phone ? 0.45 : 0.85;
  o.x += tx * loose * a.s * reach; o.y += ty * loose * a.s * reach; o.z += tz * loose * a.s; o.roll = tr * loose; o.tilt += loose * 0.3 * dir;

  // 2. the column unwinds: each piece swings out beside its own text and travels with it
  const d = clamp(i + 1 - p, -1.8, 1.8), t = ease((p - 0.03 - i * 0.035) / 0.78);
  const beside = alone({ x: dir * f.side.x * Math.cos(d * 0.55), y: f.side.y - d * f.pitch, z: -Math.abs(d) * 0.5, s: f.side.s, tilt: SIDE_TILT + d * 0.16, roll: -dir * d * 0.14 });
  o = blend(o, beside, t);
  const arc = Math.sin(Math.PI * t) * Math.min(f.W * 0.1, 0.9); o.x += dir * Math.sin(t * Math.PI * 1.5) * arc; o.z += Math.cos(t * Math.PI * 1.5) * arc;
  let yaw = t * TAU - t * d * 0.9, turn = t;   // turn: 0 in the burger, 1 beside its text

  // 3. spiral down into a whole burger, bottom bun first
  const back = ease((p - 6.1 - (5 - i) * 0.062) / 0.5);
  if (back > 0) {
    o = blend(o, inStack(f.whole, offsets[i]), back);
    const r = Math.sin(Math.PI * back) * Math.min(f.W * 0.17, 1.7), w = (1 - back) * TAU + i * Math.PI;
    o.x += Math.sin(w) * r; o.z += Math.cos(w) * r; yaw = lerp(yaw, TAU * 2, back); turn *= 1 - back;
  }

  // 4. hop into the box
  const into = packed(p);
  if (into > 0) {
    const box = arrived(p, f), [x, y, z] = PACKED, drop = ease((p - 7.5) / 0.36);
    o = blend(o, inBox(box, [x, y + offsets[i] + HOVER * 0.75 * (1 - drop), z]), into); o.z += Math.sin(Math.PI * into) * LEAD; yaw += into * box.yaw;
  }
  o.yaw = yaw; o.turn = turn; return o;
}

// the coffee drifts in beside the whole burger, lifts over the front of the box, then drops straight down into its holder
export function cupPose(p, f) {
  const inn = ease((p - 6.45) / 0.5), lift = ease((p - 6.98) / 0.5), drop = ease((p - 7.5) / 0.4), c = f.cup, box = arrived(p, f);
  let o = alone({ x: c.x + (1 - inn) * f.W * 0.5, y: c.y + (1 - inn) * f.V * 0.25, z: 0.4, s: c.s, tilt: 0.3, roll: lerp(-1.1, -0.2, inn) });
  o = blend(o, inBox(box, [SEAT[0], SEAT[1] + HOVER * (1 - drop), SEAT[2]]), lift); o.z += Math.sin(Math.PI * lift) * (f.phone ? 1.5 : 0.9);
  o.yaw = (1 - inn) * -2.5 + lift * box.yaw; return o;
}
