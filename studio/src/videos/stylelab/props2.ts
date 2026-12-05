// Props for the Clair Patterson short: 1950s car, gas pump, refinery tank, globe, bone, gauge, meteorite,
// press camera with flashbulb, long table, chair, briefcase.
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, rng, noiseFill } from "./lib";
import { NOINK } from "./ink";

export function car(col = "#a83a32", seed = 1) {
  const g = new THREE.Group();
  const paint = std(col, 0.3, 0.35), chrome = std("#d8dce0", 0.15, 0.9), glass = std("#2a3a4a", 0.1, 0.5), tyre = std("#151515", 0.8);
  const body = rbox(4.4, 0.7, 1.8, paint, 0.25); body.position.y = 0.65; g.add(body);
  const cab = rbox(2.3, 0.6, 1.6, paint, 0.22); cab.position.set(-0.2, 1.25, 0); g.add(cab);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.42), glass); w.position.set(-0.2, 1.27, s * 0.81); if (s < 0) w.rotation.y = Math.PI; g.add(w); }
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.45), glass); ws.position.set(0.97, 1.27, 0); ws.rotation.y = Math.PI / 2; ws.rotation.x = 0; g.add(ws);
  const rw = ws.clone(); rw.position.x = -1.37; rw.rotation.y = -Math.PI / 2; g.add(rw);
  for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) { const t = cyl(0.36, 0.36, 0.26, tyre, 18); t.rotation.x = Math.PI / 2; t.position.set(x, 0.36, z); g.add(t); const hub = cyl(0.17, 0.17, 0.28, chrome, 14); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.36, z); g.add(hub); }
  g.add(at(rbox(0.12, 0.22, 1.9, chrome, 0.05), 2.22, 0.48, 0)); g.add(at(rbox(0.12, 0.22, 1.9, chrome, 0.05), -2.22, 0.48, 0));
  for (const z of [-0.6, 0.6]) { const hl = sph(0.13, emissive("#fff2c8", 2.2)); hl.position.set(2.2, 0.78, z); g.add(hl); const tl = sph(0.09, emissive("#ff3020", 2)); tl.position.set(-2.2, 0.78, z); g.add(tl); }
  const pipe = cyl(0.05, 0.05, 0.3, std("#3a3a3a", 0.4, 0.7), 10); pipe.rotation.z = Math.PI / 2; pipe.position.set(-2.3, 0.3, 0.55); g.add(pipe);
  return g;
}

/** 1950s gas pump: tall rounded body, glowing globe on top, hose + nozzle */
export function gasPump(col = "#c8302a") {
  const g = new THREE.Group();
  const body = rbox(0.7, 1.7, 0.5, std(col, 0.35, 0.2), 0.12); body.position.y = 0.85; g.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), new THREE.MeshBasicMaterial({ map: ctex(200, 168, (c, w, h) => { c.fillStyle = "#f4ecd8"; c.fillRect(0, 0, w, h); c.fillStyle = "#222"; for (let i = 0; i < 3; i++) c.fillRect(24, 26 + i * 44, w - 48, 26); c.fillStyle = "#c8302a"; c.fillRect(0, 0, w, 10); }) }));
  face.position.set(0, 1.25, 0.26); g.add(face);
  const globe = sph(0.24, emissive("#fff4e0", 1.6), 20, 14); globe.position.y = 1.95; g.add(globe);
  const ring = cyl(0.25, 0.25, 0.06, std(col, 0.35), 20); ring.position.y = 1.95; g.add(ring);
  const nozzle = new THREE.Group(); nozzle.position.set(0.38, 1.05, 0.05); g.add(nozzle);
  nozzle.add(at(rbox(0.1, 0.24, 0.12, std("#2a2a2a", 0.4, 0.5), 0.03), 0, 0, 0));
  const sp = cyl(0.025, 0.02, 0.22, std("#c8ccd0", 0.2, 0.9), 8); sp.rotation.z = -1.2; sp.position.set(0.1, -0.08, 0); nozzle.add(sp);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.3, 0.6, 0.0), new THREE.Vector3(0.55, 0.3, 0.1), new THREE.Vector3(0.5, 0.9, 0.08), new THREE.Vector3(0.38, 0.95, 0.05)]), 20, 0.03, 8), std("#1a1a1a", 0.6));
  g.add(hose);
  return g;
}

export function tank(r = 4, h = 6, col = "#d8d2c4") {
  const g = new THREE.Group();
  g.add(at(cyl(r, r, h, std(col, 0.55, 0.3), 32), 0, h / 2, 0));
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, 0, 0.35), std(col, 0.55, 0.3)); top.position.y = h - r * Math.cos(0.35); top.castShadow = true; g.add(top);
  for (let i = 1; i < 4; i++) g.add(at(cyl(r + 0.03, r + 0.03, 0.08, std("#8a8478", 0.6, 0.4), 32), 0, (h * i) / 4, 0));
  // spiral stairs hint: a diagonal rail
  const rail = box(0.08, h * 1.1, 0.08, std("#5a5448", 0.6, 0.4)); rail.position.set(r * 0.72, h / 2, r * 0.72); rail.rotation.z = 0.5; g.add(rail);
  return g;
}

export function stack(h = 18, r = 0.7) {
  const g = new THREE.Group(); const m = std("#6a4a3a", 0.8);
  g.add(at(cyl(r * 0.8, r, h, m, 16), 0, h / 2, 0));
  for (let i = 1; i < 4; i++) g.add(at(cyl(r * 0.85 + 0.05, r * 0.85 + 0.05, 0.4, std("#c8c0b0", 0.7), 16), 0, h - i * 1.2, 0));
  return g;
}

/** Earth globe with painted continents and a soft atmosphere shell */
export function globe(r = 1.2) {
  const g = new THREE.Group();
  const tex = ctex(1024, 512, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#2a5aa8"); grd.addColorStop(0.5, "#2e6ec0"); grd.addColorStop(1, "#2a5aa8"); c.fillStyle = grd; c.fillRect(0, 0, w, h);
    const r = rng(42);
    const blob = (x: number, y: number, s: number, col: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 30; i++) { const a = (i / 30) * Math.PI * 2; const rr = s * (0.6 + 0.4 * Math.sin(a * 3 + x) * Math.cos(a * 2 + y)); const px = x + Math.cos(a) * rr * 1.4, py = y + Math.sin(a) * rr; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.fill(); };
    const conts: [number, number, number][] = [[220, 170, 70], [260, 300, 55], [520, 160, 80], [540, 290, 70], [720, 170, 95], [820, 340, 45], [150, 120, 40]];
    for (const [x, y, s] of conts) { blob(x, y, s, "#4a8a3a"); for (let k = 0; k < 6; k++) blob(x + (r() - 0.5) * s, y + (r() - 0.5) * s * 0.8, s * 0.45, k % 2 ? "#6a9a42" : "#8a8a4a"); }
    c.fillStyle = "#f4f6f8"; c.fillRect(0, 0, w, 28); c.fillRect(0, h - 30, w, 30);
    for (let i = 0; i < 40; i++) { c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.ellipse(r() * w, r() * h, 30 + r() * 60, 6 + r() * 8, 0, 0, Math.PI * 2); c.fill(); }
  });
  const e = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05 }));
  g.add(e);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.8, 1.6), transparent: true, opacity: 0.18, side: THREE.BackSide, depthWrite: false }));
  atm.layers.set(NOINK); g.add(atm);
  return { g, earth: e, atm };
}

/** a cartoon long bone (femur-ish) lying along x */
export function bone(col = "#ece2c6") {
  const g = new THREE.Group(); const m = std(col, 0.55);
  const shaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 1.3, 8, 18), m); shaft.rotation.z = Math.PI / 2; shaft.castShadow = true; g.add(shaft);
  for (const s of [-1, 1]) for (const z of [-0.11, 0.11]) { const k = sph(0.17, m, 18, 12); k.position.set(s * 0.8, 0, z); g.add(k); }
  return g;
}

/** lab instrument: a cabinet with a round dial; returns the needle */
export function gauge() {
  const g = new THREE.Group();
  g.add(at(rbox(0.8, 0.6, 0.45, std("#3a4a42", 0.45, 0.3), 0.04), 0, 0.3, 0));
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshBasicMaterial({ map: ctex(256, 256, (c, w, h) => { c.fillStyle = "#f4ecd2"; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#222"; c.lineWidth = 6; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.85 + i * 0.13); c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 96, h / 2 + Math.sin(a) * 96); c.lineTo(w / 2 + Math.cos(a) * 116, h / 2 + Math.sin(a) * 116); c.stroke(); } c.fillStyle = "#c8302a"; c.beginPath(); c.arc(w / 2, h / 2, 120, Math.PI * 1.85, Math.PI * 2.15); c.lineTo(w / 2, h / 2); c.fill(); }) }));
  dial.position.set(-0.12, 0.34, 0.231); g.add(dial);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 40), std("#c8ccd0", 0.2, 0.9)); rim.position.copy(dial.position); g.add(rim);
  const needle = new THREE.Group(); needle.position.set(-0.12, 0.34, 0.24); g.add(needle);
  const n = box(0.012, 0.17, 0.006, std("#111", 0.4)); n.position.y = 0.08; needle.add(n);
  needle.add(at(cyl(0.02, 0.02, 0.02, std("#111", 0.4), 10), 0, 0, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 3; i++) { const k = cyl(0.035, 0.035, 0.04, std(["#c8302a", "#e8c040", "#e8e8e8"][i], 0.4), 14); k.rotation.x = Math.PI / 2; k.position.set(0.2, 0.45 - i * 0.12, 0.24); g.add(k); }
  const lamp = sph(0.03, emissive("#ff5030", 2.5)); lamp.position.set(0.3, 0.52, 0.23); g.add(lamp);
  return { g, needle };
}

export function meteorite(s = 0.14) {
  const geo = new THREE.SphereGeometry(s, 24, 16); const p = geo.attributes.position as THREE.BufferAttribute; const r = rng(17);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.16 * Math.sin(x * 31 + 1) * Math.cos(z * 27) + 0.1 * Math.sin(y * 40); p.setXYZ(i, x * k * 1.15, y * k * 0.8, z * k); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { noiseFill(c, w, h, "#4a4440", 50, 5000, 3); for (let i = 0; i < 60; i++) { c.fillStyle = "rgba(200,190,170,0.6)"; c.fillRect(r() * w, r() * h, 3, 3); } }), roughness: 0.5, metalness: 0.5 }));
  m.castShadow = true; return m;
}

/** press camera with a flashbulb reflector; returns bulb so it can flash */
export function pressCam() {
  const g = new THREE.Group();
  g.add(at(rbox(0.16, 0.14, 0.12, std("#1e1e22", 0.4, 0.3), 0.02), 0, 0, 0));
  const lens = cyl(0.045, 0.05, 0.08, std("#111", 0.3, 0.5), 14); lens.rotation.x = Math.PI / 2; lens.position.z = 0.09; g.add(lens);
  const refl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.07, 18, 1, true), std("#e0e4e8", 0.15, 0.9, { side: THREE.DoubleSide })); refl.rotation.x = -Math.PI / 2; refl.position.set(0.12, 0.08, 0.05); g.add(refl);
  const bulbM = new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color("#fffbe8"), emissiveIntensity: 0.3, roughness: 1 });
  const bulb = sph(0.03, bulbM); bulb.position.set(0.12, 0.08, 0.06); g.add(bulb);
  return { g, bulbM };
}

export function longTable(w = 4, col = "#4a2e1e") {
  const g = new THREE.Group();
  g.add(at(rbox(w, 0.06, 0.9, std(col, 0.45), 0.02), 0, 0.76, 0));
  const cloth = rbox(w + 0.02, 0.5, 0.02, std("#2a3a5a", 0.85), 0.01); cloth.position.set(0, 0.52, 0.45); g.add(cloth);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.38, 0.38]) g.add(at(cyl(0.03, 0.03, 0.74, std("#2a1a10", 0.6), 8), x, 0.37, z));
  return g;
}

export function chair(col = "#5a3a24") {
  const g = new THREE.Group(); const m = std(col, 0.6);
  g.add(at(rbox(0.46, 0.06, 0.46, m, 0.02), 0, 0.46, 0));
  g.add(at(rbox(0.46, 0.5, 0.05, m, 0.02), 0, 0.74, -0.21));
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) g.add(at(cyl(0.022, 0.022, 0.46, m, 6), x, 0.23, z));
  return g;
}

export function briefcase() {
  const g = new THREE.Group();
  g.add(at(rbox(0.4, 0.3, 0.1, std("#5a3420", 0.5), 0.03), 0, -0.2, 0));
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), std("#2a1a10", 0.5)); h.position.y = -0.04; g.add(h);
  return g;
}

/** small, round cartoon "lead" specks */
export const leadMat = () => new THREE.MeshStandardMaterial({ color: "#4a4e58", roughness: 0.3, metalness: 0.8, emissive: "#1a1c22" });
