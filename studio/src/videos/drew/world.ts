// The sets of the Charles Drew short, built procedurally, bright and colourful (owner's look rules 12-03/12-05).
//  L  a bright 1940 blood lab + donor ward in one long room (bench at x = 0, ward x = 6..16)        (x = 0)
//  H  a sunny harbour: water, a timber pier with plasma crates, a cargo steamer                     (x = 200)
//  A  a sunny 1940s New York street with the bloodmobile and a line of donors                       (x = 400)
//  O  the Red Cross blood bank office: desk, files, window, door                                     (x = 600)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, at, ctex, plankTex, noiseFill, rng, Smoke } from "./lib";
import { deskLamp, mortarboard, scroll } from "./props";
import { chair, car } from "./props2";
import { page, rowhouse, lampPost } from "./props3";
import { tree, fineTable, hatHook } from "./props4";
import { bloodBottle, bottleRack, bloodFridge, sterilizer, thesis, donorCot, bloodmobile, ship, crate, telephone, stamp, door, deskSet, RED, PLASMA } from "./props5";
import { Char3D, CharOpts } from "./char3d";

export type SetId = "L" | "H" | "A" | "O";
export const SET_X: Record<SetId, number> = { L: 0, H: 200, A: 400, O: 600 };
const SKIN = { light: "#f0c8a2", ruddy: "#e3a985", mid: "#b07a55", dark: "#6e4530", tan: "#c89068", deep: "#5a3826", drew: "#9a6a48" };
export const WARD_X = (i: number) => 6.2 + i * 2.5; // donor cots (back row z = -1.9, head toward -x)

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { L: new THREE.Group(), H: new THREE.Group(), A: new THREE.Group(), O: new THREE.Group() };
  cast: Char3D[] = [];
  drew: Char3D; drewS: Char3D; nurse: Char3D; official: Char3D; donors: Char3D[] = []; dockers: Char3D[] = [];
  sunA!: THREE.DirectionalLight; sunH!: THREE.DirectionalLight;
  mortar!: THREE.Group; diploma!: THREE.Group; book!: THREE.Group; badBottle!: THREE.Group; held!: THREE.Group; heldB!: THREE.Group;
  lineBottles: THREE.Group[] = []; steam!: Smoke;
  truck!: ReturnType<typeof bloodmobile>; shipH!: THREE.Group; sea!: THREE.Mesh; carried: THREE.Group[] = [];
  letter!: THREE.Mesh; stampO!: THREE.Group; stampMark!: THREE.Mesh; pair: THREE.Group[] = []; doorO!: ReturnType<typeof door>; phone!: THREE.Group;

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const C = (o: CharOpts) => { const c = new Char3D(o); this.cast.push(c); return c; };
    this.drew = C({ skin: SKIN.drew, hair: "#140e0c", hairStyle: "crew", moustache: true, shirt: "#f4f6fa", coat: "#ffffff", pants: "#3a3e4e", tie: "#8a1a2a", shoes: "#2a1a14" });
    this.drewS = C({ skin: SKIN.drew, hair: "#140e0c", hairStyle: "crew", moustache: true, shirt: "#f4f6fa", vest: "#2a3a5a", pants: "#2a3a5a", tie: "#b3132b", shoes: "#2a1a14" });
    this.nurse = C({ skin: SKIN.tan, hair: "#3a2216", bun: true, shirt: "#ffffff", vest: "#f4f6fa", skirt: "#ffffff", pants: "#f0f0f0", noTie: true, nurseCap: true, shoes: "#f4f4f4" });
    this.official = C({ skin: SKIN.light, hair: "#b8b0a6", hairStyle: "bald-ring", glasses: true, shirt: "#f4f0e6", vest: "#6a6a78", pants: "#4a4a58", tie: "#2a4a7a" });
    const pal = [SKIN.light, SKIN.dark, SKIN.tan, SKIN.mid, SKIN.ruddy, SKIN.deep];
    for (let i = 0; i < 6; i++) this.donors.push(C({ skin: pal[i], hair: ["#8a5a2a", "#120c0a", "#3a2a1a", "#1a1210", "#c89a5a", "#120c0a"][i], hairStyle: i % 3 === 0 ? "side" : "crew", bun: i === 1 || i === 4, skirt: i === 1 ? "#2a7a9a" : i === 4 ? "#c8362c" : null, shirt: ["#f2c230", "#f4e8c8", "#7ab0e0", "#e8e4da", "#ffffff", "#9ad08a"][i], vest: i === 3 ? "#3a8a5a" : i === 0 ? "#2a5aa8" : null, pants: ["#3a4050", "#3a4050", "#4a3a30", "#2a2a34", "#3a4050", "#5a4a3a"][i], noTie: i !== 3, tie: "#c8362c", ladyHat: i === 4 ? { color: "#2a7a6a", band: "#ffffff", flower: "#f2c230" } : null, cap: i === 5 ? "#2a3a6a" : null }));
    for (let i = 0; i < 2; i++) this.dockers.push(C({ skin: [SKIN.ruddy, SKIN.dark][i], hair: ["#6a3a1a", "#120c0a"][i], moustache: i === 0, shirt: ["#e8e4da", "#7ab0e0"][i], vest: ["#2a5aa8", "#c8362c"][i], pants: "#2a2a34", noTie: true, cap: ["#2a3a6a", "#3a3a40"][i] }));
    // graduation props on Drew
    this.mortar = mortarboard(); this.mortar.position.set(0, 0.44, -0.01); this.mortar.rotation.x = -0.12; this.drew.head.add(this.mortar);
    this.diploma = scroll(); this.held = bloodBottle(RED, 0.85, 0.26); this.heldB = bloodBottle(RED, 0.85, 0.26);
    this.buildLab(); this.buildHarbour(); this.buildStreet(); this.buildOffice();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  // ---------------- L: lab + donor ward ----------------
  private buildLab() {
    const S = this.sets.L;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#f4f2ea" : "#8ccfc0"; g.fillRect(x * 32, y * 32, 32, 32); } }, [15, 7]), roughness: 0.3 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(6, 0, 3); S.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(128, 128, (c, w, h) => noiseFill(c, w, h, "#dff2ea", 6, 300, 3), [8, 2]), roughness: 0.8, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 4.4), wm); back.position.set(6, 2.2, -3); S.add(back);
    for (const x of [-9, 21]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), wm); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(x, 2.2, 3); S.add(w); }
    S.add(at(rbox(30, 1.1, 0.06, std("#ffffff", 0.35), 0.02), 6, 0.55, -2.97));
    S.add(at(rbox(30, 0.06, 0.1, std("#2a8a7a", 0.4), 0.02), 6, 1.12, -2.94));
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), std("#fffaf4", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(6, 4.4, 3); S.add(ceil);
    for (let i = 0; i < 7; i++) { const x = -6 + i * 4; S.add(at(cyl(0.3, 0.36, 0.14, std("#f4f2ea", 0.4), 20), x, 4.3, 0.5)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 8), emissive("#fff4e0", 2.2)); b.position.set(x, 4.2, 0.5); S.add(b); }
    for (let i = 0; i < 6; i++) {
      const x = -5.5 + i * 4.6;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.2), emissive("#e4f4ff", 1.8)); win.position.set(x, 2.55, -2.98); S.add(win);
      S.add(at(rbox(2.2, 0.1, 0.2, std("#ffffff", 0.5), 0.02), x, 1.42, -2.9));
      for (const dx of [-1.0, 0, 1.0]) S.add(at(box(0.08, 2.3, 0.1, std("#ffffff", 0.6)), x + dx, 2.55, -2.93));
      for (const dy of [-1.1, 0, 1.1]) S.add(at(box(2.1, 0.07, 0.1, std("#ffffff", 0.6)), x, 2.55 + dy, -2.93));
    }
    // lab bench: Drew stands behind at z = -0.7 facing +z
    S.add(fineTable(2.4, 0.9, 0.9, "#b87a42"));
    const rack = bottleRack(4, 1, [RED, RED, PLASMA], 5); rack.position.set(-0.85, 0.9, -0.22); S.add(rack);
    for (let i = 0; i < 6; i++) { const b = bloodBottle(i % 2 ? PLASMA : RED, 0.8, 0.26); b.position.set(-0.45 + i * 0.16, 0.9, 0.2); S.add(b); this.lineBottles.push(b); }
    this.badBottle = bloodBottle(RED, 0.7, 0.26, true); S.add(this.badBottle);
    const lamp = deskLamp(); lamp.scale.setScalar(1.3); lamp.position.set(-1.05, 0.9, 0.2); S.add(lamp);
    this.book = thesis(); this.book.position.set(0.55, 0.9, -0.08); this.book.rotation.y = 0.25; S.add(this.book);
    const fr = bloodFridge(); fr.position.set(-2.3, 0, -2.55); S.add(fr);
    const fr2 = bloodFridge(); fr2.position.set(-3.45, 0, -2.55); S.add(fr2);
    const st = sterilizer(); st.position.set(2.3, 0, -2.3); S.add(st);
    this.steam = new Smoke(7, [2.05, 1.4, -2.45], [2.55, 2.6, -2.15], "#b8cce0", 0.5, [0.25, 0.55], 0.25, 4); S.add(this.steam.group);
    S.add(at(rbox(2.2, 0.04, 0.32, std("#ffffff", 0.4), 0.01), 0.3, 2.0, -2.82));
    const sh = bottleRack(9, 1, [RED, PLASMA, RED], 8); sh.position.set(0.3, 2.02, -2.8); S.add(sh);
    S.add(at(chair("#2a8a7a"), 1.6, 0, -0.9));
    // ward: donor cots along the back wall, a second row facing them
    for (let i = 0; i < 5; i++) { const c = donorCot(i); c.position.set(WARD_X(i), 0, -1.9); S.add(c); }
    S.add(this.drew.root, this.nurse.root, this.official.root, ...this.donors.map((c) => c.root));
    S.add(this.held, this.heldB, this.diploma);
    const sun = new THREE.DirectionalLight("#fff2dc", 1.6); sun.position.set(3, 8, -9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -12; sc.right = 12; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40; sun.target.position.set(4, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#fffaf2", "#a8d8c8", 0.85));
    const key = new THREE.DirectionalLight("#ffffff", 1.05); key.position.set(-2, 4, 8); key.target.position.set(2, 1.2, 0); S.add(key, key.target);
  }

  // ---------------- H: harbour ----------------
  private buildHarbour() {
    const S = this.sets.H;
    const waterTex = ctex(512, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2a8ad0"); g.addColorStop(1, "#3aa0dc"); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`; c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 26, 2 + r() * 2, 0, 0, 7); c.fill(); } }, [60, 60]);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.18, metalness: 0.1 })); this.sea.rotation.x = -Math.PI / 2; this.sea.position.y = -0.4; S.add(this.sea);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(40, 6), new THREE.MeshStandardMaterial({ map: plankTex("#c8945a", [10, 2], 23, 8), roughness: 0.6 })); deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0.6, 6.4); S.add(deck);
    S.add(at(box(40, 0.3, 6, std("#8a5a32", 0.7)), 0, 0.42, 6.4));
    for (let i = 0; i < 21; i++) S.add(at(cyl(0.18, 0.18, 2.4, std("#6a4226", 0.8), 10), -20 + i * 2, -0.3, 3.4));
    for (let i = 0; i < 8; i++) S.add(at(cyl(0.14, 0.18, 0.4, std("#2a2a30", 0.5, 0.4), 12), -16 + i * 4.6, 0.8, 3.7));
    for (let i = 0; i < 9; i++) { const c = crate(i); c.position.set(-6 + (i % 3) * 1.1, 0.6 + Math.floor(i / 3) * 0.82, 6.6 + (i % 2) * 0.1); c.rotation.y = (i % 3) * 0.05; S.add(c); }
    for (let i = 0; i < 4; i++) { const c = crate(i + 20); c.position.set(4 + i * 1.15, 0.6, 7.2); S.add(c); }
    for (let i = 0; i < 2; i++) { const c = crate(40 + i); c.scale.setScalar(0.6); S.add(c); this.carried.push(c); }
    const cols = ["#e0a050", "#5a8ab8", "#d8786a", "#7ab07a", "#e8c870", "#c8563c"];
    for (let i = 0; i < 6; i++) { const h = rowhouse(cols[i], 6, 50 + i, i % 2 === 0); h.position.set(-15 + i * 6.4, 0.6, 12.5); h.rotation.y = Math.PI; S.add(h); }
    this.shipH = ship(); this.shipH.position.set(0, -0.4, 0); S.add(this.shipH);
    S.add(...this.dockers.map((c) => c.root));
    this.sunH = new THREE.DirectionalLight("#fff4e0", 2.3); this.sunH.castShadow = true; this.sunH.shadow.mapSize.set(2048, 2048);
    const sc = this.sunH.shadow.camera as THREE.OrthographicCamera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 140; this.sunH.shadow.bias = -0.0004;
    this.sunH.position.set(14, 30, 26); this.sunH.target.position.set(0, 0, 3); S.add(this.sunH, this.sunH.target);
    S.add(new THREE.HemisphereLight("#d8ecff", "#7ab0d8", 0.85));
  }

  // ---------------- A: sunny street with the bloodmobile (road along x at z = 0) ----------------
  private buildStreet() {
    const S = this.sets.A;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => noiseFill(g, w, h, "#7ac05a", 20, 3000, 3), [80, 80]), roughness: 0.95 }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; S.add(grass);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(300, 12), new THREE.MeshStandardMaterial({ map: ctex(512, 256, (g, w, h) => { noiseFill(g, w, h, "#9a9aa2", 18, 3000, 5); g.fillStyle = "#f4f0e0"; for (let x = 0; x < w; x += 64) g.fillRect(x, h / 2 - 3, 36, 6); }, [40, 1]), roughness: 0.85 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.004, 0); S.add(road);
    for (const s of [-1, 1]) { const sw = rbox(300, 0.16, 3, std("#e0d8c8", 0.85), 0.02); sw.position.set(0, 0.08, s * 7.5); S.add(sw); }
    const cols = ["#c8563c", "#e0a050", "#5a8ab8", "#d8786a", "#7ab07a", "#e8c870", "#b85a7a", "#5aa8a8"];
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      const x = -70 + i * 6.6, w = 5 + ((i * 7 + (s > 0 ? 3 : 0)) % 3);
      const h = rowhouse(cols[(i * 3 + (s > 0 ? 1 : 0)) % cols.length], w, i * 2 + (s > 0 ? 1 : 0), (i + (s > 0 ? 1 : 0)) % 3 === 0);
      h.position.set(x, 0, s * 9.6); h.rotation.y = s > 0 ? Math.PI : 0; S.add(h);
    }
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const l = lampPost(); l.position.set(-62 + i * 10, 0.16, s * 6.4); l.userData.cull = true; S.add(l); }
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const t = tree(i + (s > 0 ? 7 : 0)); t.position.set(-57 + i * 10, 0.16, s * 8.4); t.scale.setScalar(0.9 + ((i * 3) % 4) * 0.08); t.userData.cull = true; S.add(t); }
    for (const [x, col] of [[-16, "#2a5aa8"], [14, "#3a8a5a"], [-28, "#e0a020"]] as const) { const c = car(col, 3); c.position.set(x, 0, -3.4); c.rotation.y = Math.PI; S.add(c); }
    this.truck = bloodmobile(); this.truck.g.position.set(0, 0, 3.6); S.add(this.truck.g);
    S.add(this.drew.root, ...this.donors.map((c) => c.root));
    this.sunA = new THREE.DirectionalLight("#fff4e0", 2.4); this.sunA.castShadow = true; this.sunA.shadow.mapSize.set(2048, 2048);
    const sc = this.sunA.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120; this.sunA.shadow.bias = -0.0004;
    S.add(this.sunA, this.sunA.target);
    S.add(new THREE.HemisphereLight("#d8ecff", "#c8d8a8", 0.85));
  }
  setStreetLight(cx: number, cz: number) { this.sunA.position.set(cx + 12, 24, cz + 20); this.sunA.target.position.set(cx, 0, cz); }

  // ---------------- O: the blood bank office ----------------
  private buildOffice() {
    const S = this.sets.O;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: plankTex("#c08a52", [4, 4], 9, 8), roughness: 0.5 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const rug = rbox(3.4, 0.012, 2.4, new THREE.MeshStandardMaterial({ map: ctex(256, 180, (c, w, h) => { c.fillStyle = "#2a6a9a"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f2c230"; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); c.strokeStyle = "#c8362c"; c.lineWidth = 4; c.strokeRect(30, 30, w - 60, h - 60); }), roughness: 0.95 }), 0.004); rug.position.set(0, 0.006, 0.4); S.add(rug);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { g.fillStyle = "#fbe9c0"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4dca6"; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); }, [4, 1.5]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), wm); back.position.set(0, 2.1, -2.6); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4, 2.1, 2); S.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), wm); front.rotation.y = Math.PI; front.position.set(0, 2.1, 4.2); S.add(front);
    S.add(at(rbox(8, 1.0, 0.06, std("#7a4a2a", 0.5), 0.02), 0, 0.5, 4.17));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: ctex(240, 160, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#7ab8e8"); g.addColorStop(0.6, "#cfe6f4"); g.addColorStop(0.61, "#5aa04a"); g.addColorStop(1, "#3a7a3a"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = "#f4f0e0"; c.beginPath(); c.arc(170, 40, 18, 0, 7); c.fill(); c.fillStyle = "#2a5a2a"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(30 + i * 45, 98, 16, 0, 7); c.fill(); } }), roughness: 0.7 }));
    pic.rotation.y = Math.PI; pic.position.set(0.3, 2.1, 4.15); S.add(pic); S.add(at(rbox(1.32, 0.92, 0.04, std("#c8a040", 0.35, 0.6), 0.02), 0.3, 2.1, 4.18));
    for (let i = 0; i < 3; i++) S.add(at(chair("#5a3a24"), -2.4 + i * 0.7, 0, 3.6, undefined, Math.PI));
    S.add(at(rbox(8, 1.0, 0.06, std("#7a4a2a", 0.5), 0.02), 0, 0.5, -2.57)); S.add(at(rbox(8, 0.06, 0.1, std("#e8b840", 0.3, 0.7), 0.02), 0, 1.03, -2.54));
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#fffaf0", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, 2); S.add(ceil);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.0), emissive("#d8efff", 1.7)); win.position.set(-1.2, 2.2, -2.58); S.add(win);
    for (const dx of [-0.9, 0, 0.9]) S.add(at(box(0.08, 2.1, 0.1, std("#ffffff", 0.6)), -1.2 + dx, 2.2, -2.54)); for (const dy of [-1.0, 0, 1.0]) S.add(at(box(1.9, 0.08, 0.1, std("#ffffff", 0.6)), -1.2, 2.2 + dy, -2.54));
    for (const s of [-1, 1]) S.add(at(rbox(0.4, 2.4, 0.1, std("#b3132b", 0.85), 0.05), -1.2 + s * 1.15, 2.2, -2.46));
    const r = rng(12);
    S.add(at(rbox(1.6, 2.6, 0.45, std("#5a6a5a", 0.4, 0.3), 0.03), -3.0, 1.3, -2.3));
    for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) { S.add(at(rbox(0.7, 0.55, 0.02, std("#6a7a6a", 0.4, 0.3), 0.02), -3.38 + i * 0.76, 0.4 + k * 0.62, -2.06)); S.add(at(rbox(0.16, 0.04, 0.04, std("#e4e6ea", 0.15, 0.9), 0.01), -3.38 + i * 0.76, 0.55 + k * 0.62, -2.04)); }
    for (let i = 0; i < 9; i++) { const b = box(0.18, 0.42, 0.34, std(["#f4ecd8", "#e8d8a8", "#c8362c", "#2a6a9a", "#f2c230"][Math.floor(r() * 5)], 0.75)); b.position.set(1.0 + i * 0.22, 1.85, -2.35); b.rotation.z = (r() - 0.5) * 0.12; S.add(b); }
    S.add(at(rbox(2.2, 0.04, 0.4, std("#7a4a2a", 0.5), 0.01), 1.9, 1.62, -2.38));
    this.doorO = door("#7a4a2a"); this.doorO.g.position.set(2.6, 0, -2.5); S.add(this.doorO.g);
    const hook = hatHook(); hook.position.set(3.6, 1.9, -2.5); S.add(hook);
    S.add(fineTable(1.9, 0.95, 0.8, "#8a5230"));
    const ds = deskSet(); ds.position.set(0.1, 0.8, -0.05); S.add(ds);
    this.phone = telephone(); this.phone.position.set(-0.7, 0.8, -0.2); S.add(this.phone);
    const lamp = deskLamp(); lamp.scale.setScalar(1.3); lamp.position.set(0.8, 0.8, -0.3); S.add(lamp);
    this.letter = page("letter", 0.24, 0.32); S.add(this.letter);
    this.stampO = stamp(); S.add(this.stampO);
    this.stampMark = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), std("#c8202a", 0.7)); S.add(this.stampMark);
    for (let i = 0; i < 2; i++) { const b = bloodBottle(RED, 0.85, 0.26); S.add(b); this.pair.push(b); }
    S.add(at(chair("#5a3a24"), 0, 0, -0.95));
    S.add(this.drewS.root, this.official.root);
    const sun = new THREE.DirectionalLight("#fff2dc", 1.6); sun.position.set(-2, 6, -7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); S.add(sun);
    S.add(new THREE.HemisphereLight("#fff8ee", "#b8946a", 0.85));
    const key = new THREE.DirectionalLight("#ffffff", 1.1); key.position.set(1, 3, 5); key.target.position.set(0, 1.2, 0); S.add(key, key.target);
  }
}
