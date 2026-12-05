// The sets of the Matzeliger short, built procedurally, bright and colourful (owner's look rules 12-03).
//  A  sunny Lynn street, 1877: row houses, the shoe factory, a big stone church, a small white chapel (x = 0)
//  F  the factory floor: big windows, stitching machines, hand-lasting benches, the lasting machine, a shoe counter (x = 200)
//  W  Jan's rented workshop room: table with the cigar-box model, drawings, the machine, a hat hook (x = 400)
//  P  the Patent Office: files, desk, a clerk with Jan's drawing (x = 600)
//  C  the small church inside: pews, coloured windows, pulpit (x = 800)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, plankTex, noiseFill, rng } from "./lib";
import { deskLamp } from "./props";
import { chair } from "./props2";
import { page, rowhouse, lampPost } from "./props3";
import { shoe, shoePile, lastingBench, stitchMachine, cigarModel, lastingMachine, coins, bills, drawing, certificate, church, pew, tree, factory, hatHook } from "./props4";
import { Char3D, CharOpts } from "./char3d";

export type SetId = "A" | "F" | "W" | "P" | "C";
export const SET_X: Record<SetId, number> = { A: 0, F: 200, W: 400, P: 600, C: 800 };
const SKIN = { light: "#f0c8a2", ruddy: "#e3a985", mid: "#b07a55", dark: "#6e4530", tan: "#c89068", deep: "#5a3826", jan: "#8a5a3e" };

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { A: new THREE.Group(), F: new THREE.Group(), W: new THREE.Group(), P: new THREE.Group(), C: new THREE.Group() };
  cast: Char3D[] = [];
  jan: Char3D; buyer: Char3D; clerk: Char3D; examiner: Char3D; usher: Char3D; pastor: Char3D;
  lasters: Char3D[] = []; walkers: Char3D[] = []; flock: Char3D[] = []; customers: Char3D[] = [];
  sunA!: THREE.DirectionalLight;
  bigChurch!: ReturnType<typeof church>; smallChurch!: ReturnType<typeof church>;
  benches: ReturnType<typeof lastingBench>[] = []; stitch!: ReturnType<typeof stitchMachine>; machineF!: ReturnType<typeof lastingMachine>;
  handPile!: ReturnType<typeof shoePile>; bigPile!: ReturnType<typeof shoePile>; coinsF!: ReturnType<typeof coins>;
  modelW!: ReturnType<typeof cigarModel>; modelHeld!: ReturnType<typeof cigarModel>; machineW!: ReturnType<typeof lastingMachine>;
  cash!: THREE.Group; hatW!: THREE.Group; hook!: THREE.Group; drawP!: THREE.Mesh; patent!: THREE.Mesh; stamp!: THREE.Group; cert!: THREE.Mesh;
  jar!: ReturnType<typeof coins>; shoesHeld: THREE.Group[] = [];

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const C = (o: CharOpts) => { const c = new Char3D(o); this.cast.push(c); return c; };
    this.jan = C({ skin: SKIN.jan, hair: "#140e0c", hairStyle: "crew", moustache: true, shirt: "#f6f0e4", vest: "#2a7a9a", pants: "#34364a", tie: "#c8362c", shoes: "#2a1a14" });
    this.buyer = C({ skin: SKIN.ruddy, hair: "#8a5a2a", moustache: true, shirt: "#f4ecd8", vest: "#8a3a9a", pants: "#3a3a48", tie: "#f2c230", hat: { color: "#2a2a30", band: "#c8362c" } });
    this.clerk = C({ skin: SKIN.light, hair: "#b8b0a6", hairStyle: "bald-ring", glasses: true, shirt: "#f4f0e6", vest: "#4a6a9a", pants: "#2a2a34", tie: "#2a6a4a" });
    this.examiner = C({ skin: SKIN.tan, hair: "#3a2a1a", moustache: true, glasses: true, shirt: "#f4f0e6", vest: "#2a3a6a", pants: "#2a2a34", tie: "#c8362c", hat: { color: "#5a4a3a", band: "#1a1410" } });
    this.usher = C({ skin: SKIN.light, hair: "#c89a5a", hairStyle: "side", shirt: "#f4f0e6", vest: "#2a2a34", pants: "#2a2a34", tie: "#1a1a2a" });
    this.pastor = C({ skin: SKIN.dark, hair: "#d8d4d0", hairStyle: "bald-ring", glasses: true, shirt: "#ffffff", vest: "#24242e", pants: "#24242e", noTie: true });
    const lt = [SKIN.light, SKIN.tan, SKIN.ruddy];
    for (let i = 0; i < 3; i++) this.lasters.push(C({ skin: lt[i], hair: ["#3a2a1a", "#1a1210", "#a8682a"][i], moustache: i !== 1, shirt: ["#f0e8d8", "#e8e4da", "#f4e8c8"][i], vest: ["#8a5a32", "#c8362c", "#3a8a5a"][i], pants: "#3a3a48", noTie: true, cap: i === 2 ? "#2a3a6a" : null }));
    const pal = [SKIN.mid, SKIN.dark, SKIN.light, SKIN.tan, SKIN.deep, SKIN.ruddy];
    for (let i = 0; i < 5; i++) this.walkers.push(C({ skin: pal[i], hair: ["#1a1210", "#8a5a2a", "#120c0a", "#3a2a1a", "#1a1210"][i], bun: i === 1 || i === 3, shirt: ["#e8e4da", "#f4e8c8", "#e8e4da", "#f0e0d0", "#e8e4da"][i], vest: ["#c8362c", "#2a7a9a", "#e0a020", "#3a8a5a", "#8a4aa8"][i], skirt: i === 1 || i === 3 ? ["#2a4a7a", "#7a2a3a"][i === 1 ? 0 : 1] : null, pants: "#3a4050", noTie: i !== 0, tie: "#7a2a2a", hat: i === 0 || i === 4 ? { color: "#3a3a40", band: "#c8362c" } : null, ladyHat: i === 1 ? { color: "#2a7a6a", band: "#ffffff", flower: "#f2c230" } : null }));
    for (let i = 0; i < 4; i++) this.flock.push(C({ skin: [SKIN.deep, SKIN.mid, SKIN.dark, SKIN.tan][i], hair: ["#120c0a", "#2a1a12", "#c8c4c0", "#1a1210"][i], bun: i % 2 === 1, skirt: i % 2 === 1 ? ["#c8362c", "#2a7a9a"][i >> 1] : null, shirt: ["#f2c230", "#f4e8c8", "#3a8ad8", "#e8e4da"][i], vest: i === 2 ? "#3a8a5a" : null, pants: "#3a3a48", noTie: true, ladyHat: i === 1 ? { color: "#e0a020", band: "#ffffff", flower: "#c8362c" } : null }));
    for (let i = 0; i < 2; i++) this.customers.push(C({ skin: [SKIN.light, SKIN.mid][i], hair: ["#6a3a1a", "#120c0a"][i], bun: i === 0, skirt: i === 0 ? "#2a7a9a" : null, shirt: ["#f4e8c8", "#f2c230"][i], vest: i === 1 ? "#c8362c" : null, pants: "#3a3a48", noTie: true, ladyHat: i === 0 ? { color: "#c8362c", band: "#ffffff", flower: "#f2c230" } : null }));
    this.buildStreet(); this.buildFactory(); this.buildWorkshop(); this.buildPatent(); this.buildChurch();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  // ---------------- A: sunny street (runs along x; road at z = 0) ----------------
  private buildStreet() {
    const S = this.sets.A;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => noiseFill(g, w, h, "#7ac05a", 20, 3000, 3), [80, 80]), roughness: 0.95 }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; S.add(grass);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(300, 12), new THREE.MeshStandardMaterial({ map: ctex(512, 256, (g, w, h) => { noiseFill(g, w, h, "#c8b494", 22, 3000, 5); g.strokeStyle = "rgba(120,100,80,0.35)"; g.lineWidth = 2; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 12; x < w; x += 24) { g.strokeRect(x, y, 24, 16); } }, [40, 2]), roughness: 0.9 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.004, 0); S.add(road);
    for (const s of [-1, 1]) { const sw = rbox(300, 0.16, 3, std("#e0d8c8", 0.85), 0.02); sw.position.set(0, 0.08, s * 7.5); S.add(sw); }
    const cols = ["#c8563c", "#e0a050", "#5a8ab8", "#d8786a", "#7ab07a", "#e8c870", "#b85a7a", "#5aa8a8"];
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      const x = -70 + i * 6.6;
      if (s < 0 && ((x > -14 && x < 14) || (x > 23 && x < 38) || (x > -36 && x < -24))) continue; // factory + churches
      const w = 5 + ((i * 7 + (s > 0 ? 3 : 0)) % 3);
      const h = rowhouse(cols[(i * 3 + (s > 0 ? 1 : 0)) % cols.length], w, i * 2 + (s > 0 ? 1 : 0), (i + (s > 0 ? 1 : 0)) % 3 === 0);
      h.position.set(x, 0, s * 9.6); h.rotation.y = s > 0 ? Math.PI : 0; S.add(h);
    }
    const fac = factory(); fac.position.set(0, 0, -9.6); S.add(fac);
    this.bigChurch = church(true); this.bigChurch.g.position.set(30, 0, -10.2); S.add(this.bigChurch.g);
    this.smallChurch = church(false); this.smallChurch.g.position.set(-30, 0, -10.2); S.add(this.smallChurch.g);
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const l = lampPost(); l.position.set(-62 + i * 10, 0.16, s * 6.4); S.add(l); }
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const t = tree(i + (s > 0 ? 7 : 0)); t.position.set(-57 + i * 10, 0.16, s * 8.4); t.scale.setScalar(0.9 + ((i * 3) % 4) * 0.08); S.add(t); }
    for (const c of [this.jan, this.usher, this.pastor, ...this.walkers]) S.add(c.root);
    this.sunA = new THREE.DirectionalLight("#fff4e0", 2.4); this.sunA.castShadow = true; this.sunA.shadow.mapSize.set(2048, 2048);
    const sc = this.sunA.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120; this.sunA.shadow.bias = -0.0004;
    S.add(this.sunA, this.sunA.target);
    S.add(new THREE.HemisphereLight("#d8ecff", "#c8d8a8", 0.8));
  }
  setStreetLight(cx: number, cz: number) { this.sunA.position.set(cx + 12, 24, cz + 20); this.sunA.target.position.set(cx, 0, cz); }

  // ---------------- F: factory floor ----------------
  private buildFactory() {
    const S = this.sets.F;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ map: plankTex("#c89a62", [8, 5], 13, 8), roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wall = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { noiseFill(c, w, h, "#f4ead8", 8, 600, 2); c.fillStyle = "rgba(200,170,140,0.35)"; for (let y = 0; y < h; y += 16) { c.fillRect(0, y, w, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) c.fillRect(x, y, 2, 16); } }, [6, 2]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), wall); back.position.set(0, 3, -5); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), wall); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 10, 3, 3); S.add(w); }
    S.add(at(rbox(30, 1.0, 0.06, std("#2a7a9a", 0.6), 0.02), 0, 0.5, -4.96));
    for (let i = 0; i < 6; i++) {
      const x = -8.5 + i * 3.4;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), emissive("#e4f4ff", 1.8)); win.position.set(x, 2.9, -4.97); S.add(win);
      for (const dx of [-1.1, 0, 1.1]) S.add(at(box(0.08, 2.9, 0.1, std("#ffffff", 0.6)), x + dx, 2.9, -4.93));
      for (const dy of [-1.4, -0.47, 0.47, 1.4]) S.add(at(box(2.3, 0.07, 0.1, std("#ffffff", 0.6)), x, 2.9 + dy, -4.93));
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5.6, 3); S.add(ceil);
    for (let i = 0; i < 6; i++) S.add(at(rbox(30, 0.25, 0.3, std("#a8743e", 0.7), 0.03), 0, 5.4, -4 + i * 2.5));
    const shaft = cyl(0.05, 0.05, 30, std("#4a5a5a", 0.4, 0.6), 8); shaft.rotation.z = Math.PI / 2; shaft.position.set(0, 4.6, -1.2); S.add(shaft);
    for (let i = 0; i < 8; i++) { const p = cyl(0.22, 0.22, 0.12, std("#c8362c", 0.5), 16); p.rotation.z = Math.PI / 2; p.position.set(-9 + i * 2.6, 4.6, -1.2); S.add(p); }
    // Jan's stitching machine (he sits at z = -0.55 facing +z)
    this.stitch = stitchMachine(); this.stitch.g.position.set(-3, 0, 0); S.add(this.stitch.g);
    const st2 = stitchMachine(); st2.g.position.set(-5.4, 0, 0); S.add(st2.g);
    S.add(at(chair("#8a5a32"), -3, 0, -0.75));
    // hand-lasting benches (lasters stand at z = -2.0 facing +z)
    for (let i = 0; i < 3; i++) { const b = lastingBench(); b.g.position.set(0.6 + i * 1.7, 0, -1.5); S.add(b.g); this.benches.push(b); }
    this.handPile = shoePile(8, 4, 0.5); this.handPile.g.position.set(1.95, 0.75, -1.3); this.handPile.g.scale.setScalar(0.8); S.add(this.handPile.g);
    // crates of finished shoes along the back wall
    const r = rng(6);
    for (let i = 0; i < 7; i++) { const c = rbox(0.8, 0.5, 0.6, std("#c88a4a", 0.7), 0.03); c.position.set(-8 + i * 2.6, 0.25, -4.4); S.add(c); for (let k = 0; k < 3; k++) { const s = shoe(["#3a2418", "#7a3a1e", "#a8642a"][k]); s.position.set(-8.2 + i * 2.6 + k * 0.2, 0.5, -4.4 + (r() - 0.5) * 0.2); s.rotation.y = r() * 3; S.add(s); } }
    // the lasting machine + its huge pile (x = 7)
    this.machineF = lastingMachine(); this.machineF.g.position.set(7, 0, 0); S.add(this.machineF.g);
    this.bigPile = shoePile(70, 9, 1.3); this.bigPile.g.position.set(6.4, 0, 0.8); this.bigPile.g.scale.setScalar(0.9); S.add(this.bigPile.g);
    // shop counter by the door (x = -7): a pair on display + a coin stack
    S.add(at(rbox(1.6, 0.95, 0.6, std("#2a7a9a", 0.55), 0.03), -7, 0.475, 2.2));
    S.add(at(rbox(1.7, 0.05, 0.7, std("#e8c070", 0.4), 0.02), -7, 0.975, 2.2));
    for (const dx of [-0.07, 0.07]) { const s = shoe("#7a3a1e", 0.25); s.position.set(-7.15 + dx, 1.0, 2.2); s.rotation.y = 0.5; S.add(s); }
    this.coinsF = coins(8); this.coinsF.g.position.set(-6.75, 1.0, 2.3); this.coinsF.g.scale.setScalar(1.4); S.add(this.coinsF.g);
    for (let i = 0; i < 2; i++) { const s = new THREE.Group(); const a = shoe("#8a2a2a", 0.25); a.position.x = -0.06; const b = a.clone(); b.position.x = 0.06; s.add(a, b); S.add(s); this.shoesHeld.push(s); }
    S.add(this.jan.root, ...this.lasters.map((c) => c.root), ...this.customers.map((c) => c.root));
    const sun = new THREE.DirectionalLight("#fff2dc", 1.8); sun.position.set(2, 8, -10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -10; sc.right = 10; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40; sun.target.position.set(0, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#fff8ee", "#c89a6a", 0.8));
    const key = new THREE.DirectionalLight("#ffffff", 1.0); key.position.set(-2, 4, 8); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- W: Jan's workshop room ----------------
  private buildWorkshop() {
    const S = this.sets.W;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: plankTex("#c08a52", [4, 4], 9, 8), roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const paper = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { g.fillStyle = "#fbe7a8"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4d888"; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); g.fillStyle = "#8ac0a0"; for (let y = 16; y < h; y += 64) for (let x = 22; x < w; x += 64) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }, [4, 1.5]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), paper); back.position.set(0, 2, -2.6); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), paper); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4, 2, 2); S.add(w); }
    S.add(at(rbox(8, 0.9, 0.06, std("#ffffff", 0.6), 0.02), 0, 0.45, -2.57));
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.8, 2); S.add(ceil);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), emissive("#d8efff", 1.7)); win.position.set(1.4, 2.0, -2.58); S.add(win);
    for (const dx of [-1.0, 0, 1.0]) S.add(at(box(0.08, 2.1, 0.1, std("#ffffff", 0.6)), 1.4 + dx, 2.0, -2.54)); for (const dy of [-1.0, 0, 1.0]) S.add(at(box(2.1, 0.08, 0.1, std("#ffffff", 0.6)), 1.4, 2.0 + dy, -2.54));
    for (const s of [-1, 1]) S.add(at(rbox(0.45, 2.4, 0.1, std("#2a7a9a", 0.85), 0.05), 1.4 + s * 1.3, 2.0, -2.46));
    for (let i = 0; i < 3; i++) { const d = drawing(0.55, 0.4, 11 + i); d.position.set(-1.6 + i * 0.62, 2.1 + (i % 2) * 0.35, -2.56); d.rotation.z = (i - 1) * 0.05; S.add(d); }
    // work table (Jan stands behind at z = -0.6 facing +z)
    const wood = new THREE.MeshStandardMaterial({ map: plankTex("#a86a3a", [2, 1], 21, 6), roughness: 0.6 });
    S.add(at(rbox(1.8, 0.07, 0.9, wood, 0.02), 0, 0.8, 0));
    for (const x of [-0.82, 0.82]) for (const z of [-0.38, 0.38]) S.add(at(cyl(0.035, 0.035, 0.78, std("#7a4a24", 0.6), 8), x, 0.39, z));
    this.modelW = cigarModel(); this.modelW.g.position.set(0.35, 0.835, 0.1); S.add(this.modelW.g);
    const lamp = deskLamp(); lamp.scale.setScalar(1.3); lamp.position.set(-0.65, 0.835, -0.2); S.add(lamp);
    const tools = std("#3a4a5a", 0.35, 0.6);
    for (let i = 0; i < 4; i++) { const t = rbox(0.18, 0.015, 0.03, tools, 0.005); t.position.set(0.5 + (i % 2) * 0.12, 0.845, 0.25 - i * 0.08); t.rotation.y = i * 0.4; S.add(t); }
    for (let i = 0; i < 3; i++) { const p = page("notes", 0.22, 0.3); p.rotation.set(-Math.PI / 2, 0, 0.3 * i - 0.3); p.position.set(-0.45 + i * 0.12, 0.838 + i * 0.001, 0.25); S.add(p); }
    this.modelHeld = cigarModel(); S.add(this.modelHeld.g);
    this.cash = bills(); S.add(this.cash);
    this.machineW = lastingMachine(); this.machineW.g.position.set(-2.4, 0, -1.3); this.machineW.g.rotation.y = 0.35; S.add(this.machineW.g);
    this.hook = hatHook(); this.hook.position.set(-3.96, 1.9, 0.4); this.hook.rotation.y = Math.PI / 2; S.add(this.hook);
    S.add(at(chair("#8a3a2a"), 0, 0, -0.95));
    this.hatW = new THREE.Group(); const hm = std("#2a2a30", 0.45); const cr = sph(0.11, hm, 20, 12); cr.scale.set(1, 0.85, 1); cr.position.y = 0.06; this.hatW.add(cr); this.hatW.add(at(cyl(0.17, 0.17, 0.015, hm, 24), 0, 0.01, 0)); this.hatW.add(at(cyl(0.111, 0.111, 0.03, std("#c8362c", 0.6), 20), 0, 0.035, 0)); this.hatW.position.set(-0.3, 0.835, 0.12); this.hatW.rotation.z = 0.08; S.add(this.hatW);
    S.add(this.buyer.root, this.examiner.root);
    const sun = new THREE.DirectionalLight("#fff2dc", 1.9); sun.position.set(3, 6, -8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 30; sun.target.position.set(0, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#fff8ee", "#c89a6a", 0.8));
    const key = new THREE.DirectionalLight("#ffffff", 1.0); key.position.set(-1.5, 3, 5); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- P: the Patent Office ----------------
  private buildPatent() {
    const S = this.sets.P;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#f2ece0" : "#2a5a7a"; g.fillRect(x * 32, y * 32, 32, 32); } }, [6, 6]), roughness: 0.35 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = std("#a8d8e8", 0.8, 0, { side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.5), wm); back.position.set(0, 2.25, -2.6); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.5), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4, 2.25, 2); S.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.5, 2); S.add(ceil);
    const r = rng(12);
    for (const sx of [-2.2, 2.2]) {
      S.add(at(rbox(2.4, 3.2, 0.45, std("#8a5a32", 0.7), 0.03), sx, 1.6, -2.35));
      for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) { const b = box(0.18, 0.42, 0.34, std(["#f4ecd8", "#e8d8a8", "#c8362c", "#2a6a9a", "#f2c230"][Math.floor(r() * 5)], 0.75)); b.position.set(sx - 1.05 + i * 0.23, 0.35 + k * 0.6, -2.2); b.rotation.z = (r() - 0.5) * 0.15; S.add(b); }
    }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), emissive("#e4f4ff", 1.7)); win.position.set(0, 2.3, -2.58); S.add(win);
    const wood = new THREE.MeshStandardMaterial({ map: plankTex("#8a5230", [2, 1], 31, 6), roughness: 0.55 });
    S.add(at(rbox(2.0, 0.07, 1.0, wood, 0.02), 0, 0.8, 0)); for (const x of [-0.8, 0.8]) S.add(at(rbox(0.36, 0.78, 0.9, wood, 0.03), x, 0.39, 0));
    for (let i = 0; i < 5; i++) { const p = page("notes", 0.22, 0.3); p.rotation.set(-Math.PI / 2, 0, 0.2 * i); p.position.set(-0.7 + (i % 3) * 0.06, 0.84 + i * 0.006, 0.15); S.add(p); }
    const lamp = deskLamp(); lamp.scale.setScalar(1.3); lamp.position.set(0.7, 0.835, -0.2); S.add(lamp);
    this.drawP = drawing(0.9, 0.65, 21); S.add(this.drawP);
    this.patent = page("patent", 0.3, 0.4); S.add(this.patent);
    this.stamp = new THREE.Group(); S.add(this.stamp);
    this.stamp.add(at(cyl(0.06, 0.06, 0.06, std("#c8202a", 0.5), 16), 0, 0.03, 0)); this.stamp.add(at(cyl(0.02, 0.035, 0.14, std("#6a3a22", 0.6), 12), 0, 0.13, 0)); this.stamp.add(at(sph(0.05, std("#6a3a22", 0.6)), 0, 0.22, 0));
    S.add(at(chair("#5a3a24"), 0, 0, -0.85));
    S.add(this.clerk.root);
    const sun = new THREE.DirectionalLight("#fff2dc", 1.6); sun.position.set(-2, 6, -7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); S.add(sun);
    S.add(new THREE.HemisphereLight("#fff8ee", "#b8946a", 0.85));
    const key = new THREE.DirectionalLight("#ffffff", 1.1); key.position.set(1, 3, 5); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- C: the small church inside ----------------
  private buildChurch() {
    const S = this.sets.C;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: plankTex("#c8945a", [4, 4], 17, 8), roughness: 0.55 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const aisle = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 12), std("#c8362c", 0.9)); aisle.rotation.x = -Math.PI / 2; aisle.position.set(0, 0.006, 2); S.add(aisle);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(128, 256, (c, w, h) => { c.fillStyle = "#fbf8f0"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(150,150,170,0.25)"; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 3); }, [6, 2]), roughness: 0.8, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wm); back.position.set(0, 2.5, -4.2); S.add(back);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wm); front.position.set(0, 2.5, 7); S.add(front);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4.5, 2.5, 2); S.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5, 2); S.add(ceil);
    const glassC = ["#4a8ad8", "#f2c230", "#e8503a", "#4ab86a", "#a85ad8"];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const t = ctex(64, 128, (c) => { for (let a = 0; a < 8; a++) for (let b = 0; b < 4; b++) { c.fillStyle = glassC[(a + b + i) % 5]; c.fillRect(b * 16, a * 16, 16, 16); } });
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: 0.9, roughness: 0.3 }));
      gm.position.set(s * 4.48, 2.6, -1.5 + i * 2.6); gm.rotation.y = -s * Math.PI / 2; S.add(gm);
    }
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), emissive("#fff2c8", 1.6)); cw.position.set(0, 3.0, -4.18); S.add(cw);
    S.add(at(box(0.16, 1.6, 0.05, std("#e8b840", 0.3, 0.8)), 0, 3.0, -4.14)); S.add(at(box(0.8, 0.16, 0.05, std("#e8b840", 0.3, 0.8)), 0, 3.25, -4.14));
    S.add(at(rbox(0.9, 1.1, 0.6, std("#9a5a2e", 0.55), 0.04), 1.4, 0.55, -2.8));
    for (const s of [-1, 1]) { const v = cyl(0.12, 0.09, 0.3, std("#f4f0e6", 0.4), 12); v.position.set(s * 2.3, 0.15, -3.5); S.add(v); for (let i = 0; i < 5; i++) { const fl = sph(0.09, std(["#f2c230", "#e8503a", "#ffffff"][i % 3], 0.7)); fl.position.set(s * 2.3 + Math.cos(i * 1.3) * 0.12, 0.4 + (i % 2) * 0.08, -3.5 + Math.sin(i * 1.3) * 0.12); S.add(fl); } }
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const p = pew(2.6); p.position.set(s * 1.95, 0, -0.6 + k * 1.3); p.rotation.y = Math.PI; S.add(p); }
    this.cert = certificate(0.3, 0.22); S.add(this.cert);
    this.jar = coins(10); S.add(this.jar.g);
    S.add(...this.flock.map((c) => c.root));
    const sun = new THREE.DirectionalLight("#fff2dc", 1.4); sun.position.set(-6, 6, 2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); S.add(sun);
    S.add(new THREE.HemisphereLight("#fffaf0", "#c8a878", 0.9));
    const key = new THREE.DirectionalLight("#ffffff", 1.1); key.position.set(0, 3, -6); key.target.position.set(0, 1.2, 2); S.add(key, key.target);
  }
}
