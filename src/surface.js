import * as THREE from "three";
import { burst } from "./choreography.js";

// How each baked surface takes the light. The colour, relief and shine themselves are baked into the models.
const LOOK = {
  BunTopSkin: { clearcoat: 0.22, clearcoatRoughness: 0.42 }, Cheese: { clearcoat: 0.35, clearcoatRoughness: 0.3 }, Tomato: { clearcoat: 0.85, clearcoatRoughness: 0.12 }, Patty: { clearcoat: 0.25, clearcoatRoughness: 0.38 },
  Sauce: { clearcoat: 1, clearcoatRoughness: 0.08 }, Caramel: { clearcoat: 1, clearcoatRoughness: 0.08 }, Coffee: { clearcoat: 0.6, clearcoatRoughness: 0.1 },
};
export function studio(source, sharp) {
  let m = source; const look = LOOK[source.name];
  if (source.name === "Clear") {
    // clear plastic: only its reflections are drawn, added over whatever is behind
    m = new THREE.MeshStandardMaterial({ name: "Clear", color: "#000000", roughness: 0.36, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  } else if (look) {
    m = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(m, source);
    m.defines = { STANDARD: "", PHYSICAL: "" }; Object.assign(m, look);
  }
  if (m.name === "Cream") { m.emissive.set("#5a4638"); m.emissiveIntensity = 0.16; }                                   // light passes through cream and leaves
  if (m.name === "Lettuce") { m.normalScale.multiplyScalar(0.5); m.side = THREE.DoubleSide; m.emissive.set("#ffffff"); m.emissiveMap = m.map; m.emissiveIntensity = 0.07; }
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = sharp;
  return m;
}

// A dark photo studio with soft lamps: this is what the glossy parts reflect.
export function softboxes() {
  const s = new THREE.Scene(), lamp = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20), new THREE.MeshBasicMaterial({ color: "#171110", side: THREE.BackSide })));
  lamp("#ffe9d2", 9, 5, 4, 4, 7, 4); lamp("#ff2d16", 7, 1.6, 7, -8, 1, -2); lamp("#ffb37c", 6, 1.4, 7, 8, 2, -3); lamp("#fff1e4", 1.6, 7, 2, -3, 3, 9); lamp("#5a3524", 1, 12, 12, 0, -8, 0);
  return s;
}

// Crumbs, seeds and drops of sauce thrown out by the opening burst. They slow down and then hang in the air.
export function splash(count = 130) {
  const kinds = ["#8e0f08", "#a8160b", "#b5733a", "#d9b477", "#5b2f1a", "#4f8a22"].map((c) => new THREE.Color(c));
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.3 }), count), bits = [];
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, far = 0.9 + Math.random() ** 1.6 * 2.6, kind = Math.floor(Math.random() ** 1.3 * 6), size = (0.011 + Math.random() ** 4 * 0.03);
    bits.push({ x: Math.cos(a) * far, y: (Math.random() - 0.42) * far * 0.95, z: Math.sin(a) * far * 0.55, size, long: kind < 2 ? 1 + Math.random() * 1.2 : 0.6 + Math.random(), spin: Math.random() * 6, pace: 1.8 + Math.random() * 2.4 });
    mesh.setColorAt(i, kinds[kind]);
  }
  mesh.frustumCulled = false;
  mesh.userData.place = (at, seconds, gone, now) => {
    mesh.visible = seconds > 0 && gone < 1; if (!mesh.visible) return;
    bits.forEach((b, i) => {
      const out = (1 - Math.exp(-seconds * b.pace)) * (1 + gone * 0.9), bob = Math.sin(now * 0.5 + b.spin * 3) * 0.04;
      o.position.set(at.x + b.x * out * at.s, at.y + (b.y * out + bob) * at.s, b.z * out * at.s); o.rotation.set(b.spin + now * 0.16, b.spin * 2 + now * 0.22, 0);
      const s = b.size * at.s * Math.min(1, seconds * 6) * (1 - gone); o.scale.set(s, s * b.long, s * 0.8); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}
export const spread = (u) => burst(u).out;

// Sparks drifting up through the dark, like off a grill.
export function embers(count = 70) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([(Math.random() - 0.5) * 12, Math.random() * 8, (Math.random() - 0.6) * 5], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, scale: { value: 1 } },
    vertexShader: `attribute float seed; uniform float time, scale; varying float a;
      void main() { vec3 p = position; float y = mod(p.y + time * (.12 + seed * .28), 8.);
        p.x += sin(time * (.3 + seed) + seed * 40.) * .25; p.y = y - 4.;
        a = smoothstep(0., 1.5, y) * smoothstep(8., 4., y) * (.35 + .65 * abs(sin(time * (1. + seed * 2.) + seed * 90.)));
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = scale * (.012 + seed * seed * .03) / -v.z; }`,
    fragmentShader: `varying float a; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .38, .12, a * smoothstep(.5, .05, d) * .8); }`,
  });
  const points = new THREE.Points(g, m); points.frustumCulled = false;
  return points;
}

// The pool of coloured light behind the food. Drawn here, not in CSS, because it changes on every scrolled frame;
// the last line adds a little noise so the dark gradient shows no rings.
export function backdrop() {
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { tint: { value: new THREE.Color() }, at: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2(1, 1) } },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `uniform vec3 tint; uniform vec2 at, size;
      void main() { vec2 d = (gl_FragCoord.xy - size * (.5 + at)) / (max(size.x, size.y) * .6);
        float glow = pow(max(0., 1. - length(d) / .95), 1.9) * .95;
        float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
        gl_FragColor = vec4(mix(vec3(.0431, .0314, .0275), tint, glow) + noise / 170., 1.); }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; quad.renderOrder = -1;
  return quad;
}
