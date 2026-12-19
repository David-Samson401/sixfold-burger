import * as THREE from "three";

// The Sixfold wordmark, printed on the box lid and on the cup's paper sleeve in the site's own typeface.
export function printed(what, under) {
  const lid = what === "lid", c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 2048; c.height = lid ? 1285 : 630;
  g.fillStyle = lid ? "#15110f" : "#b58a5c"; g.fillRect(0, 0, c.width, c.height);
  if (under) for (let x = 0; x < c.width; x += 512) for (let y = 0; y < c.height; y += 512) g.drawImage(under, x, y, 512, 512);
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${lid ? 620 : 215}px "Sofia Sans Extra Condensed Variable", "Arial Narrow", sans-serif`;
  g.fillStyle = lid ? "#f6eadf" : "#2a130b";
  if (lid) g.fillText("SIXFOLD", 1024, 680); else for (const x of [0.06, 0.39, 0.73]) g.fillText("SIXFOLD", c.width * x + 70, 330);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}

// What the box stands on: nothing but its shadow, darkest where card meets table.
export function tableTop() {
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 256;
  g.filter = "blur(16px)"; g.fillStyle = "#000"; g.fillRect(56, 72, 144, 112);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 6.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.85, depthWrite: false }));
  const cast = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.ShadowMaterial({ opacity: 0.55, depthWrite: false })); cast.receiveShadow = true;
  const t = new THREE.Group(); t.add(contact, cast); t.rotation.x = -Math.PI / 2; t.position.y = -0.01; contact.renderOrder = cast.renderOrder = -0.5; return t;
}

// The wordmark again, small, on the front of the box.
export function frontMark() {
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 1024; c.height = 300;
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = '800 290px "Sofia Sans Extra Condensed Variable", "Arial Narrow", sans-serif'; g.fillStyle = "#df2415"; g.fillText("SIXFOLD", 512, 165);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.35 }));
  m.position.set(0, 0.47, 1.481); return m;
}
