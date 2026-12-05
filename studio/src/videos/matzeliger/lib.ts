// Shared helpers for the Morgan short: materials, painted canvas textures, rounded boxes, smoke sprites.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { NOINK } from "./ink";

export type V3 = [number, number, number];
export const std = (c: THREE.ColorRepresentation, rough = 0.6, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...extra });
export const emissive = (c: THREE.ColorRepresentation, k = 3) => new THREE.MeshStandardMaterial({ color: "#000000", emissive: new THREE.Color(c), emissiveIntensity: k, roughness: 1 });

export const rng = (seed: number) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

export function rbox(w: number, h: number, d: number, mat: THREE.Material, r = 0.03, seg = 3) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), mat);
  m.castShadow = true; m.receiveShadow = true; return m;
}
export function box(w: number, h: number, d: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m;
}
export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, seg = 16, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat); m.castShadow = true; m.receiveShadow = true; return m;
}
export function sph(r: number, mat: THREE.Material, w = 16, h = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat); m.castShadow = true; m.receiveShadow = true; return m;
}
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent?: THREE.Object3D, ry = 0): T => {
  o.position.set(x, y, z); o.rotation.y = ry; parent?.add(o); return o;
};

/** canvas texture painter */
export function ctex(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat: [number, number] = [1, 1], srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
/** value noise speckle over a base colour */
export function noiseFill(g: CanvasRenderingContext2D, w: number, h: number, base: string, amp = 18, n = 4000, seed = 1) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = (r() - 0.5) * amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
    const s = 2 + r() * 10; g.fillRect(r() * w, r() * h, s, s);
  }
}
export const brickTex = (base = "#7a3b2c", mortar = "#3a2622", rows = 16, cols = 8, rep: [number, number] = [1, 1], seed = 3) =>
  ctex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, mortar, 10, 800, seed);
    const r = rng(seed), bh = h / rows, bw = w / cols;
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
      const off = y % 2 ? bw / 2 : 0;
      const c = new THREE.Color(base).offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(x * bw + off + 2, y * bh + 2, bw - 4, bh - 4);
      g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(x * bw + off + 2, y * bh + bh - 7, bw - 4, 5);
    }
  }, rep);
export const plankTex = (base = "#8a6038", rep: [number, number] = [1, 1], seed = 5, n = 6) =>
  ctex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, base, 14, 1500, seed);
    const r = rng(seed); const pw = w / n;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.1);
      g.fillStyle = `#${c.getHexString()}`; g.fillRect(i * pw + 3, 0, pw - 6, h);
      g.strokeStyle = "rgba(40,20,10,0.25)"; g.lineWidth = 2;
      for (let k = 0; k < 5; k++) { g.beginPath(); const x0 = i * pw + 8 + r() * (pw - 16); g.moveTo(x0, 0); g.bezierCurveTo(x0 + 6, h * 0.3, x0 - 6, h * 0.6, x0 + 3, h); g.stroke(); }
      g.fillStyle = "#1a0f08"; g.fillRect(i * pw, 0, 3, h);
    }
  }, rep);
export const stripeTex = (a = "#e8eef6", b = "#5a78a8", n = 10) =>
  ctex(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let i = 0; i < n; i++) g.fillRect((i * w) / n, 0, w / n / 2.6, h); }, [3, 1]);
export const canvasCloth = (base = "#b8a37a", seed = 9) =>
  ctex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, base, 16, 2500, seed);
    g.strokeStyle = "rgba(60,45,25,0.12)"; g.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, [2, 2]);

// ---------- smoke: soft sprites on NOINK ----------
let puffTex: THREE.Texture | null = null;
export function puff() {
  if (puffTex) return puffTex;
  puffTex = ctex(128, 128, (g, w, h) => {
    const r = rng(77);
    for (let i = 0; i < 9; i++) {
      const x = w / 2 + (r() - 0.5) * 50, y = h / 2 + (r() - 0.5) * 40, rad = 26 + r() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
  });
  puffTex.wrapS = puffTex.wrapT = THREE.ClampToEdgeWrapping;
  return puffTex;
}
/** a deterministic smoke field: N sprites drifting/rising inside a box, posed per frame */
export class Smoke {
  group = new THREE.Group();
  private sp: { s: THREE.Sprite; p: THREE.Vector3; v: THREE.Vector3; size: number; ph: number; rot: number }[] = [];
  constructor(n: number, min: V3, max: V3, color = "#5d5a58", opacity = 0.55, size: [number, number] = [1.2, 2.6], rise = 0.05, seed = 11) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: puff(), color, transparent: true, opacity, depthWrite: false, fog: true });
      const s = new THREE.Sprite(mat); s.layers.set(NOINK); s.renderOrder = 5;
      const p = new THREE.Vector3(min[0] + r() * (max[0] - min[0]), min[1] + r() * (max[1] - min[1]), min[2] + r() * (max[2] - min[2]));
      const v = new THREE.Vector3((r() - 0.5) * 0.15, rise * (0.5 + r()), (r() - 0.5) * 0.15);
      const sz = size[0] + r() * (size[1] - size[0]);
      this.sp.push({ s, p, v, size: sz, ph: r() * 6.28, rot: (r() - 0.5) * 0.3 });
      this.group.add(s);
    }
    this.min = min; this.max = max;
  }
  private min: V3; private max: V3;
  update(t: number, density = 1) {
    const h = this.max[1] - this.min[1];
    for (const q of this.sp) {
      const y = this.min[1] + ((q.p.y - this.min[1] + q.v.y * t) % h + h) % h;
      q.s.position.set(q.p.x + q.v.x * t + Math.sin(t * 0.4 + q.ph) * 0.2, y, q.p.z + q.v.z * t);
      const k = q.size * (0.85 + 0.15 * Math.sin(t * 0.5 + q.ph));
      q.s.scale.set(k, k, 1);
      (q.s.material as THREE.SpriteMaterial).rotation = q.ph + q.rot * t;
      (q.s.material as THREE.SpriteMaterial).opacity = 0.55 * density;
      q.s.visible = density > 0.01;
    }
  }
}
