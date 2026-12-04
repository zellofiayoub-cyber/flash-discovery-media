// The sets of the Mary Anderson short, built procedurally, bright and colourful (owner's look rules 12-03).
//  A  snowy New York street, 1902: brownstones, shopfronts, streetcar on rails, lamp posts, a 1922 tourer (x = 0)
//  C  Mary's sunny study in Birmingham: desk, wiper model, notebook, patent, hourglass, purse (x = 200)
//  B  the Canadian company's office: two executives at a desk (x = 400)
//  E  the Hall of Fame gallery: gold portrait, plinth with a wiper, visitors (x = 600)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, plankTex, noiseFill, rng, Smoke } from "./lib";
import { bottle, deskLamp, paperWith } from "./props";
import { chair, longTable } from "./props2";
import { streetcar, tourer, cow, wiperModel, hourglass, purse, envelope, page, notebook, portrait, rowhouse, lampPost } from "./props3";
import { Char3D, CharOpts } from "./char3d";

export type SetId = "A" | "B" | "C" | "E";
export const SET_X: Record<SetId, number> = { A: 0, C: 200, B: 400, E: 600 };
const SKIN = { light: "#f0c8a2", ruddy: "#e3a985", mid: "#b07a55", dark: "#6e4530", tan: "#c89068", deep: "#5a3826" };

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { A: new THREE.Group(), B: new THREE.Group(), C: new THREE.Group(), E: new THREE.Group() };
  cast: Char3D[] = [];
  mary: Char3D; maryOld: Char3D; motorman: Char3D; driver: Char3D;
  passengers: Char3D[] = []; walkers: Char3D[] = []; execs: Char3D[] = []; visitors: Char3D[] = [];
  // A
  tram!: ReturnType<typeof streetcar>; car22!: ReturnType<typeof tourer>; cars22: ReturnType<typeof tourer>[] = []; moo!: ReturnType<typeof cow>;
  snow!: Smoke; sunA!: THREE.DirectionalLight; faceSnow: THREE.Mesh[] = []; flakesHit!: Smoke; rag!: THREE.Mesh;
  // C
  model!: ReturnType<typeof wiperModel>; glassSand!: ReturnType<typeof hourglass>; purseC!: THREE.Group; book!: THREE.Group; patent!: THREE.Mesh; env!: THREE.Group; letter!: THREE.Mesh; drawer!: THREE.Group; stamp!: THREE.Group;
  // B
  sketch!: THREE.Mesh;
  // E
  frame!: THREE.Group;

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const C = (o: CharOpts) => { const c = new Char3D(o); this.cast.push(c); return c; };
    this.mary = C({ skin: SKIN.light, hair: "#4a2a1a", hairStyle: "side", bun: true, shirt: "#f6f0e4", vest: "#2a6a8a", skirt: "#3a3a6a", noTie: true, shoes: "#2a1a14", ladyHat: { color: "#6a3a7a", band: "#f2c230", flower: "#f08aa8" } });
    this.maryOld = C({ skin: SKIN.light, hair: "#d8d4d0", hairStyle: "side", bun: true, glasses: true, shirt: "#f6f0e4", vest: "#7a4a8a", skirt: "#4a3a5a", noTie: true, shoes: "#2a1a14" });
    this.motorman = C({ skin: SKIN.ruddy, hair: "#3a2416", moustache: true, shirt: "#e8e4da", vest: "#2a3a7a", pants: "#2a3a7a", tie: "#1a1a2a", cap: "#22305a", shoes: "#1a1410" });
    this.driver = C({ skin: SKIN.tan, hair: "#2a1a12", moustache: false, shirt: "#f0ece2", vest: "#7a3a2a", pants: "#3a3a42", tie: "#2a4a8a", cap: "#5a4a3a", shoes: "#1a1410" });
    const pal = [SKIN.mid, SKIN.dark, SKIN.light, SKIN.tan, SKIN.deep, SKIN.ruddy];
    for (let i = 0; i < 3; i++) this.passengers.push(C({ skin: [SKIN.dark, SKIN.light, SKIN.tan][i], hair: ["#120c0a", "#8a5a2a", "#2a1a12"][i], bun: i === 1, skirt: i === 1 ? "#a83a4a" : null, shirt: ["#e8e4da", "#f4e8c8", "#e8e4da"][i], vest: ["#3a7a4a", null, "#5a4a8a"][i], pants: "#3a3a48", noTie: i === 1, tie: "#7a2a2a", hat: i !== 1 ? { color: ["#4a3a2a", "", "#2a2a30"][i], band: "#1a1410" } : null, moustache: i === 2 }));
    for (let i = 0; i < 5; i++) this.walkers.push(C({ skin: pal[i], hair: ["#1a1210", "#8a5a2a", "#120c0a", "#3a2a1a", "#1a1210"][i], bun: i === 1 || i === 3, shirt: ["#e8e4da", "#f4e8c8", "#e8e4da", "#f0e0d0", "#e8e4da"][i], vest: ["#c8362c", "#2a7a9a", "#e0a020", "#3a8a5a", "#8a4aa8"][i], skirt: i === 1 || i === 3 ? ["#2a4a7a", "#7a2a3a"][i === 1 ? 0 : 1] : null, pants: "#3a4050", noTie: i !== 0, tie: "#7a2a2a", hat: i === 0 || i === 4 ? { color: "#3a3a40", band: "#c8362c" } : null, ladyHat: i === 1 ? { color: "#2a7a6a", band: "#ffffff", flower: "#f2c230" } : null }));
    for (let i = 0; i < 2; i++) this.execs.push(C({ skin: [SKIN.light, SKIN.ruddy][i], hair: ["#b8b0a6", "#3a2a1a"][i], hairStyle: i ? "side" : "bald-ring", glasses: i === 0, moustache: i === 1, shirt: "#f4f0e6", vest: ["#2a3a5a", "#5a3a2a"][i], pants: "#2a2a34", tie: ["#c8362c", "#2a6a4a"][i] }));
    for (let i = 0; i < 4; i++) this.visitors.push(C({ skin: [SKIN.dark, SKIN.light, SKIN.mid, SKIN.tan][i], hair: ["#120c0a", "#c89a5a", "#1a1210", "#3a2a1a"][i], bun: i % 2 === 1, skirt: i % 2 === 1 ? ["#c8362c", "#2a7a9a"][i >> 1] : null, shirt: ["#3a8ad8", "#f4e8c8", "#f2c230", "#e8e4da"][i], vest: i === 3 ? "#3a8a5a" : null, pants: "#3a3a48", noTie: true }));
    this.buildStreet(); this.buildStudy(); this.buildCompany(); this.buildHall();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  // ---------------- A: snowy street (runs along x; rails at z = 0) ----------------
  private buildStreet() {
    const S = this.sets.A;
    const snowTex = ctex(512, 512, (g, w, h) => noiseFill(g, w, h, "#e6ebf2", 14, 3000, 3), [60, 60]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; S.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(300, 12), new THREE.MeshStandardMaterial({ map: ctex(512, 256, (g, w, h) => { noiseFill(g, w, h, "#d8dce4", 26, 5000, 5); g.fillStyle = "rgba(120,110,110,0.35)"; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, h * 0.3 + Math.random() * h * 0.4, 40 + Math.random() * 80, 3); }, [20, 1]), roughness: 0.85 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.004, 0); S.add(road);
    const rail = std("#6a6e78", 0.3, 0.8);
    for (const z of [-0.72, 0.72]) S.add(at(box(300, 0.05, 0.08, rail), 0, 0.03, z));
    for (const s of [-1, 1]) { const sw = rbox(300, 0.16, 3, std("#e8eaf0", 0.85), 0.02); sw.position.set(0, 0.08, s * 7.5); S.add(sw); }
    const cols = ["#c8563c", "#e0a050", "#5a8ab8", "#d8786a", "#7ab07a", "#e8c870", "#b85a7a", "#5aa8a8"];
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      const w = 5 + ((i * 7 + (s > 0 ? 3 : 0)) % 3);
      const h = rowhouse(cols[(i * 3 + (s > 0 ? 1 : 0)) % cols.length], w, i * 2 + (s > 0 ? 1 : 0), (i + (s > 0 ? 1 : 0)) % 3 === 0);
      h.position.set(-70 + i * 6.6, 0, s * 9.6); h.rotation.y = s > 0 ? Math.PI : 0; S.add(h);
    }
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const l = lampPost(); l.position.set(-62 + i * 10, 0.16, s * 6.4); S.add(l); }
    // overhead wire + poles
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) S.add(at(cyl(0.08, 0.1, 6.6, std("#2a3a32", 0.5, 0.4), 8), -64 + i * 10, 3.3, s * 6.1));
    for (let i = 0; i < 14; i++) at(cyl(0.015, 0.015, 12.2, std("#1a1a1a", 0.5), 4), -64 + i * 10, 6.4, 0, S).rotation.x = Math.PI / 2;
    at(cyl(0.02, 0.02, 300, std("#1a1a1a", 0.5), 4), 0, 6.3, 0, S).rotation.z = Math.PI / 2;
    // streetcar
    this.tram = streetcar(); S.add(this.tram.g);
    // 1922 tourers (hero + a row for "standard")
    for (let i = 0; i < 4; i++) { const t = tourer(["#2a3a6a", "#8a2a2a", "#2a5a3a", "#1a1a20"][i]); S.add(t.g); this.cars22.push(t); }
    this.car22 = this.cars22[0];
    this.moo = cow(); S.add(this.moo.g);
    // falling snow (follows the camera), and a burst that hits the motorman's face
    this.snow = new Smoke(260, [-6, -1, -6], [6, 7, 6], "#ffffff", 0.9, [0.05, 0.11], -0.35, 17); S.add(this.snow.group);
    this.flakesHit = new Smoke(40, [-0.4, -0.3, -0.4], [0.4, 0.5, 0.4], "#ffffff", 0.9, [0.03, 0.07], -0.2, 23); S.add(this.flakesHit.group);
    const sm = std("#ffffff", 0.85);
    for (let i = 0; i < 9; i++) { const b = sph(0.035 + (i % 3) * 0.012, sm, 10, 8); this.faceSnow.push(b); }
    this.rag = sph(0.07, std("#7a2a2a", 0.9), 8, 6); (this.rag.geometry as THREE.BufferGeometry).scale(1.4, 0.6, 1); S.add(this.rag);
    for (const c of [this.mary, this.motorman, this.driver, ...this.passengers, ...this.walkers]) S.add(c.root);
    // bright winter light: high soft sun + strong sky fill + a face fill that follows the camera (set per shot)
    this.sunA = new THREE.DirectionalLight("#fff6ea", 2.2); this.sunA.castShadow = true; this.sunA.shadow.mapSize.set(2048, 2048);
    const sc = this.sunA.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120; this.sunA.shadow.bias = -0.0004;
    S.add(this.sunA, this.sunA.target);
    S.add(new THREE.HemisphereLight("#dfeaff", "#d8d4cc", 0.75));
  }
  setStreetLight(cx: number, cz: number) {
    this.sunA.position.set(cx + 14, 24, cz + 18); this.sunA.target.position.set(cx, 0, cz);
  }

  // ---------------- C: Mary's sunny study ----------------
  private buildStudy() {
    const S = this.sets.C;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: plankTex("#c08a52", [4, 4], 9, 8), roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ map: ctex(256, 180, (g, w, h) => { g.fillStyle = "#b8384a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#f2c230"; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = "#2a6a8a"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(40 + i * 44, h / 2, 14, 0, 7); g.fill(); } }), roughness: 0.9 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, 0.8); S.add(rug);
    const paper = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { g.fillStyle = "#f8e8b8"; g.fillRect(0, 0, w, h); g.fillStyle = "#f0d490"; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); g.fillStyle = "#e8a8a8"; for (let y = 16; y < h; y += 64) for (let x = 22; x < w; x += 64) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }, [4, 1.5]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), paper); back.position.set(0, 2, -3); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), paper); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4.5, 2, 2); S.add(w); }
    S.add(at(rbox(9, 1.0, 0.06, std("#ffffff", 0.6), 0.02), 0, 0.5, -2.96));
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4, 2); S.add(ceil);
    // big window on the back wall with sunlight
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), emissive("#d8efff", 1.6)); win.position.set(1.6, 2.1, -2.97); S.add(win);
    for (const dx of [-1.2, 0, 1.2]) S.add(at(box(0.08, 2.3, 0.1, std("#ffffff", 0.6)), 1.6 + dx, 2.1, -2.93)); for (const dy of [-1.1, 0, 1.1]) S.add(at(box(2.5, 0.08, 0.1, std("#ffffff", 0.6)), 1.6, 2.1 + dy, -2.93));
    for (const s of [-1, 1]) { const cu = rbox(0.5, 2.6, 0.1, std("#c8384a", 0.85), 0.05); cu.position.set(1.6 + s * 1.5, 2.1, -2.85); S.add(cu); }
    // bookshelf + frames + plant
    const shelfM = std("#8a5a32", 0.7);
    S.add(at(rbox(1.6, 2.4, 0.4, shelfM, 0.03), -2.6, 1.2, -2.75));
    const r = rng(4);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 7; i++) { const b = box(0.12 + r() * 0.06, 0.32 + r() * 0.1, 0.28, std(["#c8362c", "#2a6a8a", "#f2c230", "#3a8a5a", "#7a4a8a"][Math.floor(r() * 5)], 0.7)); b.position.set(-3.25 + i * 0.2, 0.35 + k * 0.56, -2.65); S.add(b); }
    const pot = cyl(0.22, 0.17, 0.4, std("#c86a3a", 0.7), 14); pot.position.set(3.6, 0.2, -2.4); S.add(pot);
    for (let i = 0; i < 9; i++) { const l = sph(0.22, std("#3a9a4a", 0.7), 10, 8); l.scale.set(1, 1.6, 0.5); l.position.set(3.6 + Math.cos(i) * 0.2, 0.7 + (i % 3) * 0.25, -2.4 + Math.sin(i) * 0.2); l.rotation.z = Math.cos(i) * 0.5; S.add(l); }
    // desk (Mary sits/stands behind it at z = -0.8 facing +z)
    const wood = new THREE.MeshStandardMaterial({ map: plankTex("#9a6034", [2, 1], 21, 6), roughness: 0.6 });
    S.add(at(rbox(2.0, 0.07, 0.95, wood, 0.02), 0, 0.86, 0));
    for (const x of [-0.8, 0.8]) S.add(at(rbox(0.36, 0.82, 0.88, wood, 0.03), x, 0.41, 0));
    S.add(at(rbox(1.3, 0.04, 0.9, wood, 0.01), 0, 0.42, -0.02));
    this.drawer = new THREE.Group(); this.drawer.position.set(0, 0.72, 0.0); S.add(this.drawer);
    this.drawer.add(at(rbox(1.2, 0.2, 0.86, std("#8a5430", 0.6), 0.02), 0, 0, 0)); this.drawer.add(at(sph(0.03, std("#d8a83a", 0.3, 0.8)), 0, 0, 0.45));
    const lamp = deskLamp(); lamp.scale.setScalar(1.3); lamp.position.set(-0.75, 0.895, -0.25); S.add(lamp);
    this.model = wiperModel(); this.model.g.position.set(0.15, 0.895, 0.05); this.model.g.rotation.y = Math.PI; S.add(this.model.g);
    this.glassSand = hourglass(); this.glassSand.g.position.set(0.6, 0.895, 0.1); S.add(this.glassSand.g);
    this.purseC = purse(); S.add(this.purseC);
    this.book = notebook(); S.add(this.book);
    this.patent = page("patent", 0.3, 0.4); S.add(this.patent);
    this.letter = page("letter", 0.24, 0.32); S.add(this.letter);
    this.env = envelope(); S.add(this.env);
    // rubber stamp (for the patent)
    this.stamp = new THREE.Group(); S.add(this.stamp);
    this.stamp.add(at(cyl(0.05, 0.05, 0.05, std("#c8202a", 0.5), 16), 0, 0.025, 0)); this.stamp.add(at(cyl(0.018, 0.03, 0.12, std("#6a3a22", 0.6), 12), 0, 0.11, 0)); this.stamp.add(at(sph(0.04, std("#6a3a22", 0.6)), 0, 0.19, 0));
    const ch = chair("#8a3a2a"); ch.position.set(0, 0, -0.95); S.add(ch);
    S.add(this.maryOld.root, this.mary.root);
    // light: sun through the window + bright room fill + a soft key toward the desk
    const sun = new THREE.DirectionalLight("#fff2dc", 1.9); sun.position.set(3, 6, -8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 30; sun.target.position.set(0, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#fff8ee", "#c89a6a", 0.75));
    const key = new THREE.DirectionalLight("#ffffff", 0.9); key.position.set(-1.5, 3, 5); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- B: the company office ----------------
  private buildCompany() {
    const S = this.sets.B;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: plankTex("#a8743e", [4, 4], 41, 8), roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { g.fillStyle = "#a8d8b8"; g.fillRect(0, 0, w, h); g.fillStyle = "#98c8a8"; for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 8, h); }, [4, 1.5]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wm); back.position.set(0, 2, -2.6); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4.2, 2, 2); S.add(w); }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.0), emissive("#dff2ff", 1.6)); win.position.set(-2.0, 2.1, -2.58); S.add(win);
    for (const dx of [-0.9, 0, 0.9]) S.add(at(box(0.07, 2.1, 0.08, std("#ffffff", 0.6)), -2.0 + dx, 2.1, -2.55));
    S.add(at(rbox(1.4, 2.2, 0.4, std("#7a4a2a", 0.7), 0.03), 2.2, 1.1, -2.35));
    const r = rng(9); for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const b = box(0.15, 0.36, 0.26, std(["#2a4a7a", "#7a2a2a", "#2a6a4a", "#c8a040"][Math.floor(r() * 4)], 0.7)); b.position.set(1.7 + i * 0.2, 0.5 + k * 0.62, -2.25); S.add(b); }
    const clock = cyl(0.3, 0.3, 0.05, std("#f4f0e4", 0.5), 24); clock.rotation.x = Math.PI / 2; clock.position.set(0.3, 3.0, -2.55); S.add(clock);
    const t = longTable(2.6, "#7a4a2a"); S.add(t);
    for (let i = 0; i < 2; i++) { const c = chair("#5a3a24"); c.position.set(-0.55 + i * 1.1, 0, -0.75); S.add(c); }
    for (let i = 0; i < 3; i++) { const b = paperWith("none", 0.22, 0.3); b.rotation.set(-Math.PI / 2, 0, 0.2 * i); b.position.set(-0.9 + i * 0.25, 0.8, 0.15); S.add(b); }
    const ink = bottle("#1a1a3a", 0.12); ink.position.set(0.9, 0.78, -0.1); S.add(ink);
    this.sketch = page("notes", 0.3, 0.4); S.add(this.sketch);
    S.add(...this.execs.map((e) => e.root));
    const sun = new THREE.DirectionalLight("#fff2dc", 2.0); sun.position.set(-3, 6, -6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); S.add(sun);
    S.add(new THREE.HemisphereLight("#fff8ee", "#b8946a", 0.75));
    const key = new THREE.DirectionalLight("#ffffff", 1.0); key.position.set(1, 3, 5); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- E: Hall of Fame gallery ----------------
  private buildHall() {
    const S = this.sets.E;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { noiseFill(g, w, h, "#f2ece0", 8, 600, 3); g.strokeStyle = "rgba(160,140,110,0.4)"; g.lineWidth = 3; for (let i = 0; i < w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [6, 6]), roughness: 0.3 }));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = std("#2a5a8a", 0.8, 0, { side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 5), wm); back.position.set(0, 2.5, -3); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(20, 5), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 6, 2.5, 3); S.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), std("#fff8ec", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5, 3); S.add(ceil);
    for (let i = -1; i <= 1; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), emissive("#fff6e4", 2.2)); p.rotation.x = Math.PI / 2; p.position.set(i * 3, 4.98, 1); S.add(p); }
    this.frame = portrait(1.1, 1.4); this.frame.position.set(0, 2.2, -2.95); S.add(this.frame);
    for (const s of [-1, 1]) { const f2 = portrait(0.7, 0.9); f2.position.set(s * 3.2, 2.2, -2.95); f2.scale.setScalar(0.8); S.add(f2); (f2.children[1] as THREE.Mesh).material = std(s > 0 ? "#e8d8b8" : "#d8e0e8", 0.7); }
    // plinth + glass case + a wiper blade inside
    S.add(at(rbox(0.7, 1.0, 0.7, std("#f4f0e6", 0.4), 0.03), 0, 0.5, -1.6));
    const caseM = new THREE.MeshStandardMaterial({ color: "#e8f6ff", transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
    S.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), caseM), 0, 1.25, -1.6));
    const bl = rbox(0.5, 0.04, 0.05, std("#16161a", 0.8), 0.01); bl.position.set(0, 1.08, -1.6); bl.rotation.y = 0.5; S.add(bl);
    const rope = (x: number) => { S.add(at(cyl(0.04, 0.06, 0.9, std("#d8b040", 0.3, 0.8), 12), x, 0.45, -0.6)); };
    rope(-1.2); rope(1.2); const rp = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 6, 24, Math.PI), std("#c8202a", 0.7)); rp.position.set(0, 0.85, -0.6); rp.rotation.z = Math.PI; rp.scale.y = 0.2; S.add(rp);
    S.add(...this.visitors.map((v) => v.root), this.maryOld.root);
    const spot = new THREE.SpotLight("#fff4e0", 30, 8, 0.5, 0.5, 1.2); spot.position.set(0, 4.6, 0.6); spot.target.position.set(0, 2.0, -2.9); S.add(spot, spot.target);
    S.add(new THREE.HemisphereLight("#fffaf0", "#c8b8a0", 0.8));
    const key = new THREE.DirectionalLight("#ffffff", 1.1); key.position.set(1, 4, 6); key.castShadow = true; key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }
}
