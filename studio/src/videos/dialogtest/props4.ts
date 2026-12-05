// Props for the Matzeliger short (shoe-lasting machine, Lynn 1877-1889). Procedural, bright, original designs.
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, noiseFill, rng } from "./lib";

const wood = (c = "#b07a44") => std(c, 0.6);

/** one shoe (toe toward +z), ~0.27 m long */
export function shoe(col = "#3a2418", shine = 0.35) {
  const g = new THREE.Group(); const m = std(col, shine); const sole = std("#1a1210", 0.7);
  g.add(at(rbox(0.095, 0.022, 0.27, sole, 0.01), 0, 0.011, 0));
  const heel = rbox(0.08, 0.035, 0.07, sole, 0.01); heel.position.set(0, 0.03, -0.1); g.add(heel);
  const back = rbox(0.09, 0.085, 0.14, m, 0.035); back.position.set(0, 0.062, -0.055); g.add(back);
  const toe = sph(0.05, m, 14, 10); toe.scale.set(0.95, 0.62, 1.55); toe.position.set(0, 0.045, 0.06); g.add(toe);
  const open = cyl(0.036, 0.036, 0.01, std("#2a1a14", 0.8), 12); open.scale.set(1, 1, 1.3); open.position.set(0, 0.106, -0.07); g.add(open);
  for (let i = 0; i < 3; i++) g.add(at(box(0.05, 0.004, 0.006, std("#f2e6c8", 0.6)), 0, 0.1 - i * 0.01, -0.005 + i * 0.025));
  return g;
}
const SHOE_COLS = ["#3a2418", "#7a3a1e", "#1a1a20", "#a8642a", "#5a2a1a", "#8a2a2a"];
/** a pile of shoe pairs; show(n) reveals the first n pairs (pile grows upward) */
export function shoePile(maxPairs = 40, seed = 3, spread = 0.7) {
  const g = new THREE.Group(); const r = rng(seed); const items: THREE.Group[] = [];
  for (let i = 0; i < maxPairs; i++) {
    const p = new THREE.Group();
    const a = shoe(SHOE_COLS[Math.floor(r() * SHOE_COLS.length)]); a.position.x = -0.055; p.add(a);
    const b = a.clone(); b.position.x = 0.055; p.add(b);
    const layer = Math.floor(i / 7), k = i % 7;
    const ang = k / 7 * Math.PI * 2 + layer * 0.6, rad = (k === 0 ? 0 : spread * 0.45) * (1 - layer * 0.12);
    p.position.set(Math.cos(ang) * rad + (r() - 0.5) * 0.05, layer * 0.085 + 0.002, Math.sin(ang) * rad + (r() - 0.5) * 0.05);
    p.rotation.set((r() - 0.5) * 0.3 * Math.min(1, layer), r() * 6.28, (r() - 0.5) * 0.3 * Math.min(1, layer));
    g.add(p); items.push(p);
  }
  return { g, show: (n: number) => items.forEach((p, i) => (p.visible = i < n)) };
}

/** a wooden last (foot form), sole UP as on a lasting jack, toe toward +z */
export function lastForm(col = "#d8a868") {
  const g = new THREE.Group(); const m = std(col, 0.5);
  const f = sph(0.06, m, 16, 12); f.scale.set(0.85, 0.8, 2.1); f.position.set(0, 0, 0.02); g.add(f);
  const c = sph(0.055, m, 12, 10); c.scale.set(0.9, 1.1, 1.0); c.position.set(0, -0.03, -0.07); g.add(c);
  return g;
}
/** leather upper being pulled over the last (sole-up), drawn as a soft shell with a pulled flap */
export function leather(col = "#b8642e") {
  const g = new THREE.Group(); const m = std(col, 0.55, 0, { side: THREE.DoubleSide });
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), m); s.scale.set(0.9, 0.95, 2.05); s.position.set(0, 0.005, 0.02); s.castShadow = true; g.add(s);
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07), m); flap.position.set(0, 0.03, 0.17); flap.rotation.x = -0.6; g.add(flap);
  return { g, flap };
}

/** a hand-lasting bench: low bench, iron jack with a last sole-up at ~0.95 m, tacks, hammer, pincers */
export function lastingBench() {
  const g = new THREE.Group();
  g.add(at(rbox(1.1, 0.06, 0.55, wood("#a8703c"), 0.02), 0, 0.72, 0));
  for (const x of [-0.48, 0.48]) for (const z of [-0.22, 0.22]) g.add(at(cyl(0.03, 0.03, 0.7, wood("#7a4a24"), 8), x, 0.35, z));
  const iron = std("#3a4a5a", 0.35, 0.6);
  g.add(at(cyl(0.025, 0.04, 0.2, iron, 10), 0, 0.85, 0.05));
  const last = lastForm(); last.rotation.z = Math.PI; last.position.set(0, 0.99, 0.05); g.add(last);
  const lea = leather(); lea.g.rotation.z = Math.PI; lea.g.position.set(0, 0.995, 0.05); g.add(lea.g);
  const tb = rbox(0.14, 0.05, 0.1, std("#c8362c", 0.6), 0.01); tb.position.set(0.33, 0.775, 0.1); g.add(tb);
  for (let i = 0; i < 8; i++) g.add(at(cyl(0.004, 0.001, 0.02, std("#9aa4b0", 0.3, 0.8), 4), 0.29 + (i % 4) * 0.025, 0.81, 0.08 + (i >> 2) * 0.03));
  const ham = new THREE.Group(); ham.add(at(cyl(0.01, 0.012, 0.22, wood("#c89058"), 8), 0, 0, 0)); ham.add(at(rbox(0.04, 0.035, 0.09, iron, 0.006), 0, 0.11, 0.02)); ham.rotation.set(Math.PI / 2, 0, 0.4); ham.position.set(-0.32, 0.77, 0.1); g.add(ham);
  return { g, last, lea };
}

/** treadle stitching machine on a table (needle bobs via setT) */
export function stitchMachine() {
  const g = new THREE.Group();
  g.add(at(rbox(0.9, 0.05, 0.5, wood("#9a6436"), 0.02), 0, 0.74, 0));
  const iron = std("#1f3a36", 0.35, 0.5), gold = std("#e0b040", 0.3, 0.8);
  for (const x of [-0.38, 0.38]) g.add(at(rbox(0.06, 0.72, 0.4, iron, 0.02), x, 0.36, 0));
  g.add(at(rbox(0.6, 0.1, 0.3, iron, 0.03), 0, 0.08, 0.02));
  const body = new THREE.Group(); body.position.set(0, 0.77, -0.02); g.add(body);
  body.add(at(rbox(0.12, 0.3, 0.14, iron, 0.04), 0.18, 0.15, 0));
  body.add(at(rbox(0.46, 0.1, 0.12, iron, 0.04), 0.0, 0.32, 0));
  body.add(at(rbox(0.1, 0.12, 0.12, iron, 0.03), -0.2, 0.24, 0));
  body.add(at(box(0.46, 0.012, 0.004, gold), 0.0, 0.32, 0.062));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 20), std("#2a2a2a", 0.4, 0.6)); wheel.rotation.y = Math.PI / 2; wheel.position.set(0.27, 0.28, 0); body.add(wheel);
  const needle = cyl(0.006, 0.006, 0.12, std("#c8ccd4", 0.25, 0.9), 6); needle.position.set(-0.2, 0.14, 0); body.add(needle);
  const work = shoe("#a8642a"); work.rotation.y = Math.PI / 2; work.position.set(-0.16, 0.03, 0.02); body.add(work);
  return { g, setT: (t: number) => { needle.position.y = 0.14 + Math.sin(t * 1.8) * 0.03; wheel.rotation.x = t * 0.5; } };
}

const cigarLabel = (base: string, accent: string, seed: number) => ctex(256, 128, (c, w, h) => {
  noiseFill(c, w, h, base, 10, 200, seed);
  c.strokeStyle = accent; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
  c.fillStyle = "#f6e8c0"; c.beginPath(); c.ellipse(w / 2, h / 2, 62, 38, 0, 0, 7); c.fill(); c.strokeStyle = accent; c.lineWidth = 5; c.stroke();
  c.fillStyle = accent; c.beginPath(); c.arc(w / 2, h / 2, 18, 0, 7); c.fill();
  c.fillStyle = "#f6e8c0"; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(24 + i * 23, 22, 4, 0, 7); c.fill(); c.beginPath(); c.arc(24 + i * 23, h - 22, 4, 0, 7); c.fill(); }
});
/** Jan's first model: cigar boxes, wooden dowels, coiled wire, a crank and two little pincer arms over a last */
export function cigarModel() {
  const g = new THREE.Group();
  const cols: [string, string][] = [["#c8362c", "#f2c230"], ["#2a6a9a", "#f2c230"], ["#e8a030", "#8a1a2a"], ["#3a8a4a", "#f6e8c0"]];
  const boxAt = (i: number, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => {
    const [b, a] = cols[i % cols.length];
    const side = std("#a8622a", 0.6), lab = new THREE.MeshStandardMaterial({ map: cigarLabel(b, a, i + 2), roughness: 0.6 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, lab, side, lab, side]); m.castShadow = true; m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
  };
  boxAt(0, 0.34, 0.08, 0.22, 0, 0.04, 0);
  boxAt(1, 0.26, 0.07, 0.18, 0.02, 0.115, -0.01, 0.08);
  boxAt(2, 0.12, 0.16, 0.12, -0.1, 0.23, -0.03, -0.1);
  boxAt(3, 0.1, 0.06, 0.16, 0.11, 0.18, 0.0, 0.2);
  const dow = wood("#e0b070");
  const post = cyl(0.012, 0.012, 0.26, dow, 8); post.position.set(0.02, 0.28, 0.03); g.add(post);
  const last = lastForm("#e8c088"); last.scale.setScalar(0.7); last.rotation.z = Math.PI; last.position.set(0.02, 0.42, 0.05); g.add(last);
  const lea = leather("#c87a3a"); lea.g.scale.setScalar(0.7); lea.g.rotation.z = Math.PI; lea.g.position.set(0.02, 0.425, 0.05); g.add(lea.g);
  const wire = std("#d89040", 0.3, 0.9);
  for (let i = 0; i < 2; i++) { const coil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), wire); coil.position.set(0.15, 0.24 + i * 0.012, 0.06); coil.rotation.x = Math.PI / 2; g.add(coil); }
  const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.018, i * 0.004, Math.sin(i * 0.9) * 0.018))), 80, 0.003, 5), wire); spring.position.set(-0.12, 0.31, 0.06); g.add(spring);
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(0.02 + s * 0.09, 0.36, 0.05); g.add(a);
    a.add(at(cyl(0.008, 0.008, 0.12, dow, 6), 0, 0.06, 0)); const tip = rbox(0.03, 0.02, 0.02, std("#3a4a5a", 0.35, 0.6), 0.005); tip.position.set(0, 0.12, 0); a.add(tip);
    arms.push(a);
  }
  const crank = new THREE.Group(); crank.position.set(0.19, 0.1, 0.0); g.add(crank);
  crank.add(at(cyl(0.035, 0.035, 0.012, std("#c8a040", 0.3, 0.8), 16), 0, 0, 0)).rotation.z = Math.PI / 2;
  const hdl = cyl(0.006, 0.006, 0.06, dow, 6); hdl.rotation.z = Math.PI / 2; hdl.position.set(0.03, 0.03, 0); crank.add(hdl);
  // loose wires
  for (let i = 0; i < 3; i++) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.15 + i * 0.1, 0.08, 0.11), new THREE.Vector3(-0.1 + i * 0.08, 0.2, 0.13), new THREE.Vector3(0.0 + i * 0.03, 0.33, 0.07)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.003, 4), wire)); }
  return { g, setT: (t: number) => { const k = Math.sin(t * 0.35); arms[0].rotation.z = -0.35 - k * 0.25; arms[1].rotation.z = 0.35 + k * 0.25; crank.rotation.x = t * 0.2; } };
}

/** the lasting machine: green iron pedestal, head with pincer jaws over a last on a jack, flywheel + belt, shoe chute */
export function lastingMachine() {
  const g = new THREE.Group();
  const iron = std("#2a6a5a", 0.38, 0.45), dark = std("#24302e", 0.4, 0.6), gold = std("#e8b840", 0.28, 0.85), steel = std("#c0c6d0", 0.25, 0.9);
  g.add(at(rbox(0.8, 0.12, 0.7, dark, 0.04), 0, 0.06, 0));
  const ped = cyl(0.13, 0.2, 0.9, iron, 18); ped.position.set(0, 0.55, -0.1); g.add(ped);
  g.add(at(rbox(0.5, 0.24, 0.42, iron, 0.06), 0, 1.08, -0.1));
  for (const y of [0.25, 0.9]) { const r = new THREE.Mesh(new THREE.TorusGeometry(y > 0.5 ? 0.135 : 0.195, 0.012, 6, 24), gold); r.rotation.x = Math.PI / 2; r.position.set(0, y, -0.1); g.add(r); }
  g.add(at(box(0.5, 0.015, 0.004, gold), 0, 1.15, 0.112));
  // column + overhanging head
  g.add(at(rbox(0.14, 0.62, 0.16, iron, 0.04), 0, 1.5, -0.26));
  g.add(at(rbox(0.34, 0.16, 0.5, iron, 0.06), 0, 1.78, -0.06));
  g.add(at(box(0.34, 0.012, 0.004, gold), 0, 1.78, 0.192));
  // jack + last + leather
  const jack = cyl(0.03, 0.045, 0.22, steel, 10); jack.position.set(0, 1.31, 0.12); g.add(jack);
  const last = lastForm(); last.rotation.z = Math.PI; last.position.set(0, 1.47, 0.12); g.add(last);
  const lea = leather("#b8642e"); lea.g.rotation.z = Math.PI; lea.g.position.set(0, 1.475, 0.12); g.add(lea.g);
  // pincer jaws on arms from the head
  const jaws: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.11, 1.72, 0.12); g.add(a);
    a.add(at(cyl(0.014, 0.014, 0.2, steel, 8), 0, -0.1, 0)); const p = rbox(0.05, 0.035, 0.04, gold, 0.008); p.position.set(0, -0.2, 0); a.add(p);
    jaws.push(a);
  }
  const ham = new THREE.Group(); ham.position.set(0, 1.7, 0.12); g.add(ham); ham.add(at(cyl(0.012, 0.012, 0.14, steel, 8), 0, -0.07, 0)); ham.add(at(cyl(0.025, 0.025, 0.03, gold, 10), 0, -0.15, 0));
  // flywheel on the side + belt up out of frame
  const fw = new THREE.Group(); fw.position.set(0.36, 1.08, -0.1); g.add(fw);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 10, 32), dark); rim.rotation.y = Math.PI / 2; fw.add(rim);
  for (let i = 0; i < 6; i++) { const sp = box(0.02, 0.5, 0.025, gold); sp.rotation.x = (i * Math.PI) / 6; fw.add(sp); }
  fw.add(at(cyl(0.05, 0.05, 0.08, gold, 12), 0, 0, 0)).rotation.z = Math.PI / 2;
  const belt = box(0.012, 3.0, 0.06, std("#6a3a1a", 0.7)); belt.position.set(0.4, 2.6, -0.1); g.add(belt);
  // chute with finished shoes
  const chute = rbox(0.24, 0.03, 0.5, steel, 0.01); chute.position.set(-0.32, 0.9, 0.18); chute.rotation.set(0.5, 0, 0.15); g.add(chute);
  const out = shoe("#7a3a1e", 0.25); out.position.set(-0.33, 0.9, 0.18); out.rotation.set(0.5, 0, 0.15); g.add(out);
  return {
    g, last, lea, out,
    setT: (t: number, run = 1) => {
      const c = t * 0.55 * run;
      fw.rotation.x = c;
      const k = run * (0.5 + 0.5 * Math.sin(c * 2));
      jaws[0].rotation.z = -0.15 - k * 0.3; jaws[1].rotation.z = 0.15 + k * 0.3;
      ham.position.y = 1.7 - Math.max(0, Math.sin(c * 4)) * 0.06 * run;
      const ph = ((c * 0.35) % 1 + 1) % 1; out.position.set(-0.33 - ph * 0.06, 0.95 - ph * 0.2, 0.08 + ph * 0.25); out.visible = run > 0;
    },
  };
}

/** stack of coins; set(n) shows n */
export function coins(max = 8) {
  const g = new THREE.Group(); const m = std("#f0c040", 0.25, 0.9); const items: THREE.Mesh[] = [];
  for (let i = 0; i < max; i++) { const c = cyl(0.04, 0.04, 0.012, m, 20); c.position.set(Math.sin(i * 2.3) * 0.004, 0.006 + i * 0.0125, Math.cos(i * 1.7) * 0.004); g.add(c); items.push(c); }
  return { g, set: (n: number) => items.forEach((c, i) => (c.visible = i < n)) };
}

const billTex = () => ctex(256, 112, (c, w, h) => {
  noiseFill(c, w, h, "#bfe0b0", 10, 200, 7);
  c.strokeStyle = "#2a6a3a"; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
  c.fillStyle = "#2a6a3a"; c.beginPath(); c.ellipse(w / 2, h / 2, 34, 36, 0, 0, 7); c.fill();
  c.fillStyle = "#e8f4e0"; c.beginPath(); c.ellipse(w / 2, h / 2 - 4, 14, 17, 0, 0, 7); c.fill();
  c.font = "bold 40px serif"; c.fillStyle = "#2a6a3a"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("10", 40, h / 2); c.fillText("10", w - 40, h / 2);
});
/** a fan of five ten-dollar bills (= fifty dollars) */
export function bills() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.07), m); b.position.set((i - 2) * 0.012, (i - 2) * 0.004, i * 0.002); b.rotation.z = (i - 2) * 0.18; b.translateY(0.03); g.add(b); }
  return g;
}

/** a big cream sheet covered in impossibly dense machine drawings */
export function drawing(w = 0.9, h = 0.65, seed = 5) {
  const t = ctex(900, 650, (c, W, H) => {
    noiseFill(c, W, H, "#f8f0d8", 8, 600, seed);
    const r = rng(seed); c.strokeStyle = "#1a3a8a"; c.lineCap = "round";
    c.lineWidth = 6; c.strokeRect(14, 14, W - 28, H - 28);
    for (let i = 0; i < 26; i++) {
      const x = 60 + r() * (W - 120), y = 60 + r() * (H - 120), R = 12 + r() * 70;
      c.lineWidth = 2 + r() * 2.5; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
      if (r() > 0.4) { const n = 8 + Math.floor(r() * 10); for (let k = 0; k < n; k++) { const a = (k / n) * 6.28; c.beginPath(); c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.lineTo(x + Math.cos(a) * (R + 9), y + Math.sin(a) * (R + 9)); c.stroke(); } }
      c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
    }
    for (let i = 0; i < 70; i++) { c.lineWidth = 1.5 + r() * 2; c.beginPath(); c.moveTo(40 + r() * (W - 80), 40 + r() * (H - 80)); c.lineTo(40 + r() * (W - 80), 40 + r() * (H - 80)); c.stroke(); }
    for (let i = 0; i < 12; i++) { const x = 60 + r() * (W - 200), y = 60 + r() * (H - 150); c.lineWidth = 2.5; c.strokeRect(x, y, 40 + r() * 120, 20 + r() * 70); for (let k = 0; k < 8; k++) { c.lineWidth = 1; c.beginPath(); c.moveTo(x + k * 9, y); c.lineTo(x + k * 9 + 20, y + 30); c.stroke(); } }
    c.fillStyle = "#c8202a"; for (let i = 0; i < 18; i++) { c.font = "bold 22px serif"; c.fillText(String.fromCharCode(65 + Math.floor(r() * 26)), 40 + r() * (W - 80), 40 + r() * (H - 80)); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }));
  return m;
}

/** ornate share certificate */
export function certificate(w = 0.3, h = 0.22) {
  const t = ctex(300, 220, (c, W, H) => {
    noiseFill(c, W, H, "#f6f0dc", 6, 200, 3);
    c.strokeStyle = "#2a7a4a"; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
    c.lineWidth = 2; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(8 + (i * (W - 16)) / 40, 8, 6, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(8 + (i * (W - 16)) / 40, H - 8, 6, Math.PI, 7); c.stroke(); }
    c.fillStyle = "#2a7a4a"; c.fillRect(60, 40, W - 120, 14);
    c.fillStyle = "rgba(40,40,70,0.55)"; for (let y = 80; y < H - 50; y += 16) c.fillRect(40, y, W - 80 - (y % 3) * 20, 3);
    c.fillStyle = "#e0b040"; c.beginPath(); c.arc(W - 60, H - 50, 22, 0, 7); c.fill();
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }));
}

/** a church facade facing +z. big = stone church with a tall spire; small = white clapboard chapel. door pivots open. */
export function church(big: boolean) {
  const g = new THREE.Group();
  const W = big ? 10 : 6.5, H = big ? 9 : 5.2, D = big ? 14 : 9;
  const wall = big ? new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { noiseFill(c, w, h, "#d8c8a8", 22, 900, 8); c.strokeStyle = "rgba(110,90,70,0.45)"; c.lineWidth = 3; for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 32); c.stroke(); } } }, [3, 3]), roughness: 0.9 })
    : new THREE.MeshStandardMaterial({ map: ctex(128, 256, (c, w, h) => { c.fillStyle = "#fbf8f0"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(150,150,170,0.35)"; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 3); }, [4, 3]), roughness: 0.8 });
  g.add(at(rbox(W, H, D, wall, 0.05), 0, H / 2, -D / 2));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, W * 0.62, H * 0.45, 4, 1), std(big ? "#5a6a7a" : "#c8362c", 0.7)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, D / W * 1.0); roof.position.set(0, H + H * 0.22, -D / 2); g.add(roof);
  // tower + spire
  const tw = big ? 3.2 : 2.0, th = big ? 6 : 3;
  g.add(at(rbox(tw, th, tw, wall, 0.05), 0, H + th / 2 - 0.5, -0.4 - tw / 2));
  const sp = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.62, big ? 9 : 4.5, 4), std(big ? "#4a5a6a" : "#f4f0e6", 0.6)); sp.rotation.y = Math.PI / 4; sp.position.set(0, H + th - 0.5 + (big ? 4.5 : 2.25), -0.4 - tw / 2); g.add(sp);
  g.add(at(box(0.12, 1.0, 0.12, std("#e8b840", 0.3, 0.8)), 0, H + th - 0.5 + (big ? 9.3 : 4.9), -0.4 - tw / 2));
  // door arch + doors
  const dw = big ? 2.4 : 1.6, dh = big ? 3.4 : 2.5;
  g.add(at(rbox(dw + 0.5, dh + 0.4, 0.3, std(big ? "#b8a888" : "#e8e2d4", 0.8), 0.05), 0, dh / 2 + 0.2, 0.1));
  const doorM = std(big ? "#9a3a2a" : "#c8362c", 0.55);
  const doors: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * dw / 2, 0.2, 0.28); g.add(piv);
    const d = rbox(dw / 2, dh, 0.08, doorM, 0.02); d.position.set(-s * dw / 4, dh / 2, 0); piv.add(d);
    piv.add(at(sph(0.05, std("#e8b840", 0.3, 0.8)), -s * (dw / 2 - 0.15), dh / 2, 0.06));
    doors.push(piv);
  }
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), emissive(big ? "#7a6450" : "#fff0c8", big ? 0.8 : 1.4)); inner.position.set(0, 0.2 + dh / 2, 0.26); g.add(inner);
  g.add(at(rbox(dw + 1.4, 0.2, 1.2, std("#c8c0b0", 0.85), 0.03), 0, 0.1, 0.8));
  // windows
  const glassC = ["#4a8ad8", "#e8b840", "#c8362c", "#3a9a5a"];
  for (const s of [-1, 1]) for (let k = 0; k < (big ? 1 : 1); k++) {
    const wx = s * (dw / 2 + (big ? 1.8 : 1.3));
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(big ? 1.1 : 0.8, big ? 2.6 : 1.6), new THREE.MeshStandardMaterial({ map: ctex(64, 128, (c, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { c.fillStyle = glassC[(i + j) % 4]; c.fillRect(j * 16, i * 16, 16, 16); } c.strokeStyle = "#2a2a2a"; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * 16); c.lineTo(w, i * 16); c.stroke(); } }), emissive: "#ffffff", emissiveIntensity: 0.25, roughness: 0.3 }));
    gm.position.set(wx, big ? 4.2 : 2.6, 0.03); g.add(gm);
  }
  return { g, doors };
}

/** church pew facing +z */
export function pew(w = 2.4, col = "#9a5a2e") {
  const g = new THREE.Group(); const m = std(col, 0.55);
  g.add(at(rbox(w, 0.06, 0.42, m, 0.02), 0, 0.45, 0));
  g.add(at(rbox(w, 0.5, 0.05, m, 0.02), 0, 0.72, -0.2));
  for (const s of [-1, 1]) g.add(at(rbox(0.06, 0.9, 0.5, m, 0.02), s * w / 2, 0.45, -0.02));
  return g;
}

/** a lollipop street tree (summer green) */
export function tree(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  g.add(at(cyl(0.12, 0.18, 2.6, std("#7a5232", 0.8), 8), 0, 1.3, 0));
  const leaf = std(["#4aa84a", "#5ab84a", "#3a9a52"][seed % 3], 0.75);
  for (let i = 0; i < 6; i++) { const s = sph(0.9 + r() * 0.5, leaf, 12, 10); s.position.set((r() - 0.5) * 1.2, 3.2 + r() * 1.0, (r() - 0.5) * 1.2); g.add(s); }
  return g;
}

/** a brick factory with a tall chimney, rows of big windows and a painted shoe sign (faces +z) */
export function factory() {
  const g = new THREE.Group();
  const brick = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { noiseFill(c, w, h, "#c8603c", 20, 900, 4); c.fillStyle = "rgba(250,230,210,0.5)"; for (let y = 0; y < h; y += 16) { c.fillRect(0, y, w, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) c.fillRect(x, y, 2, 16); } }, [6, 4]), roughness: 0.9 });
  g.add(at(rbox(24, 12, 14, brick, 0.05), 0, 6, -7));
  const trim = std("#f4ecd8", 0.7), glass = new THREE.MeshStandardMaterial({ color: "#a8d0f0", roughness: 0.1, metalness: 0.3, emissive: "#6a9ac8", emissiveIntensity: 0.25 });
  for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) {
    const x = -10.4 + i * 2.6, y = 2.2 + f * 3.6;
    g.add(at(rbox(1.7, 2.5, 0.14, trim, 0.03), x, y, 0.02));
    g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.25), glass), x, y, 0.1));
  }
  g.add(at(rbox(24.4, 0.5, 0.6, trim, 0.05), 0, 11.9, 0.1));
  const ch = cyl(0.8, 1.1, 14, brick, 16); ch.position.set(8, 14, -10); g.add(ch);
  g.add(at(cyl(1.0, 1.0, 0.6, trim, 16), 8, 21, -10));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), new THREE.MeshBasicMaterial({ map: ctex(600, 140, (c, w, h) => { c.fillStyle = "#f2c230"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8a1a2a"; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = "#3a2418"; for (const x of [130, 300, 470]) { c.beginPath(); c.ellipse(x, 78, 70, 26, 0, 0, 7); c.fill(); c.fillRect(x - 70, 40, 60, 40); } }) }));
  sign.position.set(0, 10.6, 0.2); g.add(sign);
  return g;
}

/** a coat hook board with a bowler hat and a jacket */
export function hatHook() {
  const g = new THREE.Group();
  g.add(at(rbox(0.7, 0.1, 0.04, wood("#8a5a32"), 0.01), 0, 0, 0));
  const hat = new THREE.Group(); hat.position.set(-0.15, -0.05, 0.12); g.add(hat);
  const hm = std("#2a2a30", 0.5);
  hat.add(at(sph(0.11, hm, 16, 10), 0, 0.03, 0)).scale.set(1, 0.85, 1);
  const br = cyl(0.17, 0.17, 0.015, hm, 20); br.position.y = -0.02; hat.add(br);
  hat.rotation.x = 1.1;
  const coat = rbox(0.34, 0.6, 0.08, std("#3a4a6a", 0.8), 0.06); coat.position.set(0.15, -0.34, 0.06); g.add(coat);
  return g;
}

/** owner 12-05 ("a table is not three lines"): a crafted work table - bevelled two-tone top with a darker edge band,
 * moulded apron, lathe-turned legs with collars and feet, a drawer with a brass pull, plank grain + wear. Top at y = h. */
export function fineTable(w = 1.8, d = 0.9, h = 0.835, col = "#a86a3a") {
  const g = new THREE.Group();
  const grain = ctex(512, 256, (c, W, H) => {
    noiseFill(c, W, H, col, 16, 1500, 31);
    const r = rng(17); c.lineWidth = 2;
    for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(60,30,10,${0.12 + r() * 0.15})`; const y = r() * H; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 4); c.stroke(); }
    c.fillStyle = "rgba(40,20,8,0.55)"; for (let k = 1; k < 4; k++) c.fillRect(0, (k * H) / 4 - 1, W, 3);
    c.fillStyle = "rgba(255,240,210,0.10)"; c.fillRect(W * 0.3, H * 0.35, W * 0.4, H * 0.3);
  });
  const top = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.42, metalness: 0.02 });
  const dark = std(new THREE.Color(col).multiplyScalar(0.62).getStyle(), 0.5);
  g.add(at(rbox(w, 0.06, d, top, 0.025, 4), 0, h - 0.03, 0));
  g.add(at(rbox(w + 0.03, 0.022, d + 0.03, dark, 0.01), 0, h - 0.07, 0));
  // apron + moulding
  for (const s of [-1, 1]) { g.add(at(rbox(w - 0.16, 0.11, 0.03, dark, 0.012), 0, h - 0.14, s * (d / 2 - 0.07))); g.add(at(rbox(0.03, 0.11, d - 0.16, dark, 0.012), s * (w / 2 - 0.07), h - 0.14, 0)); }
  g.add(at(rbox(w - 0.2, 0.018, 0.02, std("#e8b840", 0.3, 0.7), 0.006), 0, h - 0.205, d / 2 - 0.06));
  // turned legs
  const prof = [[0.03, 0], [0.045, 0.02], [0.03, 0.06], [0.026, 0.25], [0.04, 0.33], [0.028, 0.4], [0.034, 0.55], [0.036, h - 0.2], [0.04, h - 0.19], [0.04, h - 0.08]].map(([r, y]) => new THREE.Vector2(r, y));
  const legG = new THREE.LatheGeometry(prof, 18);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(legG, dark); l.castShadow = true; l.position.set(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)); g.add(l);
    const col2 = cyl(0.044, 0.044, 0.025, std("#e8b840", 0.3, 0.7), 16); col2.position.set(sx * (w / 2 - 0.08), 0.33, sz * (d / 2 - 0.08)); g.add(col2); }
  // drawer
  g.add(at(rbox(0.5, 0.085, 0.02, top, 0.01), w * 0.18, h - 0.14, d / 2 - 0.05));
  g.add(at(sph(0.018, std("#e8b840", 0.25, 0.85), 12, 8), w * 0.18, h - 0.14, d / 2 - 0.035));
  // lower stretcher
  g.add(at(rbox(w - 0.2, 0.04, 0.04, dark, 0.012), 0, 0.18, 0));
  return g;
}
