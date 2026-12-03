// The five sets of the Clair Patterson short, built procedurally, each with its own lighting rig.
//  A  1950s street with cars + a gas station, a refinery yard off to the side (x = 0)   dusk smog / clean day
//  B  Patterson's clean room (x = 200)
//  C  the old dusty lab at Caltech (x = 400)
//  D  campus lawn with palms (x = 600)
//  E  dark stage: Earth globe, bones diagram, Midgley's press table, sick bed, contract desk, the panel (x = 800)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, plankTex, noiseFill, rng, Smoke, brickTex } from "./lib";
import { cottage, bed, bottle, flask, beaker, burner, palm, paperWith, deskLamp, hall } from "./props";
import { car, gasPump, tank, stack, globe, bone, gauge, meteorite, pressCam, longTable, chair, briefcase, leadMat } from "./props2";
import { Char3D, CharOpts } from "./char3d";
import { NOINK } from "./ink";

export type SetId = "A" | "B" | "C" | "D" | "E";
export const SET_X: Record<SetId, number> = { A: 0, B: 200, C: 400, D: 600, E: 800 };
// local anchors on the dark stage
export const E_GLOBE: [number, number, number] = [0, 1.6, 0];
export const E_BONES = 12, E_PRESS = 24, E_BED = 34, E_DESK = 44, E_PANEL = 56;

const SKIN = { light: "#f0c8a2", ruddy: "#e3a985", mid: "#b07a55", dark: "#6e4530", tan: "#c89068" };

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { A: new THREE.Group(), B: new THREE.Group(), C: new THREE.Group(), D: new THREE.Group(), E: new THREE.Group() };
  cast: Char3D[] = [];
  patterson: Char3D; pattersonW: Char3D; midgley: Char3D; oilman: Char3D;
  walkers: Char3D[] = []; kids: Char3D[] = []; workers: Char3D[] = []; reporters: Char3D[] = []; panel: Char3D[] = [];
  // A
  cars: THREE.Group[] = []; heroCar: THREE.Group; pump: THREE.Group; smog: Smoke; exhaust: Smoke; greenGas: Smoke;
  sunA: THREE.DirectionalLight; hemiA: THREE.HemisphereLight; refinery: THREE.Group;
  // B / C
  meteor: THREE.Mesh; meteorC: THREE.Mesh; needleB: THREE.Group; needleC: THREE.Group; dust: Smoke; crumple: THREE.Mesh; handSpecks: THREE.Mesh[] = [];
  // D
  case_: THREE.Group;
  // E
  earth: ReturnType<typeof globe>; specks: THREE.Mesh[] = []; bowl: THREE.Group; splash: THREE.Mesh[] = [];
  cams: { g: THREE.Group; bulbM: THREE.MeshStandardMaterial }[] = []; flashL: THREE.PointLight; thermo: THREE.Mesh;
  paperL: THREE.Mesh; paperR: THREE.Mesh; panelChair: THREE.Group; labLamp: THREE.PointLight;

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const C = (o: CharOpts) => { const c = new Char3D(o); this.cast.push(c); return c; };
    this.patterson = C({ skin: SKIN.light, hair: "#5a3a22", hairStyle: "side", glasses: true, coat: "#f4f2ec", shirt: "#dfe6ee", tie: "#2a4a6a", pants: "#4a4a52", shoes: "#2a1a14" });
    this.pattersonW = C({ skin: SKIN.light, hair: "#5a3a22", hairStyle: "side", glasses: true, coat: "#fbfbfb", shirt: "#fbfbfb", noTie: true, pants: "#f0f0f2", shoes: "#e8e8ec", cap: "#f6f6f8" });
    this.midgley = C({ skin: SKIN.ruddy, hair: "#8a7a6a", hairStyle: "bald-ring", shirt: "#f0ece2", vest: "#3a3a4a", pants: "#3a3a4a", tie: "#9a2a2a", shoes: "#1a1410" });
    this.oilman = C({ skin: SKIN.light, hair: "#2a2020", hairStyle: "side", moustache: true, shirt: "#e8e4da", vest: "#22242c", pants: "#22242c", tie: "#c8a020", hat: { color: "#2a2a30", band: "#8a6a20" }, shoes: "#111" });
    for (let i = 0; i < 5; i++) this.walkers.push(C({ skin: [SKIN.mid, SKIN.light, SKIN.dark, SKIN.ruddy, SKIN.tan][i], hair: ["#1a1210", "#8a5a2a", "#120c0a", "#3a2a1a", "#1a1210"][i], hairStyle: i % 2 ? "crew" : "side", bun: i === 1 || i === 3, shirt: ["#3a7ac8", "#e8c040", "#e86a4a", "#4aa86a", "#8a5aa8"][i], skirt: i === 1 || i === 3 ? ["#3a4a6a", "#6a3a3a"][i === 1 ? 0 : 1] : null, pants: "#3a4050", noTie: i !== 0, tie: "#7a2a2a", hat: i === 0 || i === 4 ? { color: "#5a4a3a", band: "#2a2020" } : null, shoes: "#2a1a14" }));
    for (let i = 0; i < 2; i++) this.kids.push(C({ skin: [SKIN.light, SKIN.mid][i], hair: ["#8a5a2a", "#1a1210"][i], hairStyle: "crew", bun: i === 1, shirt: ["#e84a3a", "#3ab0d8"][i], pants: "#3a4a6a", skirt: i === 1 ? "#e8c040" : null, noTie: true, scale: 0.68, shoes: "#f0f0f0" }));
    for (let i = 0; i < 3; i++) this.workers.push(C({ skin: [SKIN.ruddy, SKIN.light, SKIN.mid][i], shirt: "#5a6a7a", pants: "#3a4250", noTie: true, cap: "#2a2a30", moustache: i !== 1, shoes: "#2a1a14" }));
    for (let i = 0; i < 4; i++) this.reporters.push(C({ skin: [SKIN.light, SKIN.ruddy, SKIN.mid, SKIN.light][i], hair: "#2a2020", shirt: "#e8e4da", vest: ["#5a4a3a", "#3a4a5a", "#4a4a3a", "#5a3a3a"][i], pants: "#3a3a42", tie: ["#7a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a2a"][i], hat: { color: ["#6a5a4a", "#3a3a40", "#5a4a32", "#4a4a4a"][i], band: "#1a1410" }, moustache: i % 2 === 1 }));
    for (let i = 0; i < 4; i++) this.panel.push(C({ skin: [SKIN.light, SKIN.ruddy, SKIN.light, SKIN.mid][i], hair: ["#b8b0a6", "#3a2a1a", "#8a6a4a", "#d8d2c8"][i], hairStyle: i % 2 ? "side" : "bald-ring", glasses: i === 0 || i === 3, moustache: i === 1 || i === 2, shirt: "#ece8de", vest: ["#2a2a34", "#3a3028", "#2a3440", "#34302a"][i], pants: "#2a2a30", tie: ["#7a2a2a", "#2a4a6a", "#3a5a3a", "#5a2a4a"][i] }));
    this.buildStreet(); this.buildClean(); this.buildLab(); this.buildCampus(); this.buildDark();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  // ---------------- A: street + gas station + refinery yard ----------------
  private buildStreet() {
    const S = this.sets.A;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => noiseFill(g, w, h, "#5a6a3a", 24, 5000, 3), [80, 80]), roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; S.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 260), new THREE.MeshStandardMaterial({ map: ctex(256, 512, (g, w, h) => { noiseFill(g, w, h, "#3a3a3e", 18, 4000, 5); g.fillStyle = "#e8d070"; for (let y = 0; y < h; y += 64) g.fillRect(w / 2 - 4, y, 8, 34); }, [1, 30]), roughness: 0.8 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.005, -60); S.add(road);
    for (const s of [-1, 1]) { const sw = rbox(3, 0.15, 260, std("#b8b0a0", 0.85), 0.02); sw.position.set(s * 6, 0.07, -60); S.add(sw); }
    const r = rng(21);
    const cols = ["#e8dcc0", "#d8b8a0", "#c8d8c8", "#f0e0b0", "#d8c8d8"];
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
      const z = 22 - i * 9; if (s < 0 && z > -2 && z < 12) continue; // gas station lot on the left
      const c = cottage(cols[(i + (s > 0 ? 2 : 0)) % 5], ["#7a3a2a", "#4a5a6a", "#5a4a3a"][i % 3]); c.position.set(s * 12.5, 0, z); c.rotation.y = -s * Math.PI / 2; S.add(c);
      if (i % 2 === 0) { const t = palm(6 + r() * 3, i * 3 + (s > 0 ? 1 : 0)); t.position.set(s * 8.4, 0, z + 4); S.add(t); }
    }
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const z = 18 - i * 11; S.add(at(cyl(0.06, 0.08, 4.2, std("#2a2a2e", 0.5, 0.5), 8), s * 4.9, 2.1, z)); const l = sph(0.18, emissive("#ffe0a8", 1.8)); l.position.set(s * 4.6, 4.2, z); S.add(l); }
    // gas station: canopy + pump on the left lot
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(10, 14), std("#8a8478", 0.85)); lot.rotation.x = -Math.PI / 2; lot.position.set(-11, 0.02, 5); S.add(lot);
    this.pump = gasPump(); this.pump.position.set(-8.6, 0.02, 5); this.pump.rotation.y = Math.PI / 2; S.add(this.pump);
    const p2 = gasPump("#2a6ab8"); p2.position.set(-8.6, 0.02, 7.2); p2.rotation.y = Math.PI / 2; S.add(p2);
    S.add(at(rbox(4, 0.3, 7, std("#e8e4d8", 0.6), 0.05), -9.2, 4.0, 6)); for (const z of [3, 9]) S.add(at(cyl(0.12, 0.12, 4, std("#c8302a", 0.5), 10), -9.2, 2, z));
    const shop = rbox(5, 3, 5, std("#f0ece2", 0.7), 0.05); shop.position.set(-14, 1.5, 6); S.add(shop);
    // cars
    const ccol = ["#a83a32", "#3a7a9a", "#d8c890", "#4a8a5a", "#8a3a6a", "#e8e0d0"];
    for (let i = 0; i < 6; i++) { const c = car(ccol[i], i); c.rotation.y = Math.PI / 2 * (i % 2 ? 1 : -1); S.add(c); this.cars.push(c); }
    this.heroCar = this.cars[0];
    // refinery visible at the end of the street + the 1924 yard off to the side (x 40..80)
    this.refinery = new THREE.Group(); S.add(this.refinery);
    for (let i = 0; i < 5; i++) { const t = tank(5 + (i % 2) * 2, 7 + (i % 3) * 2); t.position.set(-26 + i * 13, 0, -150 - (i % 2) * 10); this.refinery.add(t); }
    for (let i = 0; i < 4; i++) { const st = stack(26 + i * 4, 1.0); st.position.set(-18 + i * 12, 0, -175); this.refinery.add(st); }
    // 1924 yard
    const Y = new THREE.Group(); Y.position.set(60, 0, -60); S.add(Y);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => noiseFill(g, w, h, "#5a5048", 30, 5000, 9), [10, 10]), roughness: 0.95 })); yard.rotation.x = -Math.PI / 2; yard.position.y = 0.02; Y.add(yard);
    const shed = rbox(10, 5, 7, new THREE.MeshStandardMaterial({ map: brickTex("#7a3b2c", "#3a2622", 18, 10, [3, 2], 4), roughness: 0.85 }), 0.05); shed.position.set(0, 2.5, -6); Y.add(shed);
    const sroof = rbox(10.6, 0.3, 7.6, std("#3a3a3e", 0.6, 0.3), 0.04); sroof.position.set(0, 5.1, -6); Y.add(sroof);
    const sdoor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), emissive("#c8e86a", 1.2)); sdoor.position.set(0, 1.5, -2.48); Y.add(sdoor);
    for (const x of [-3.2, 3.2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), emissive("#d8f08a", 1.0)); w.position.set(x, 2.8, -2.48); Y.add(w); }
    for (let i = 0; i < 3; i++) { const t = tank(3, 5, "#c8c0b0"); t.position.set(-14 + i * 8, 0, -18); Y.add(t); }
    const st2 = stack(20, 0.8); st2.position.set(7, 0, -10); Y.add(st2);
    for (let i = 0; i < 6; i++) { const b = cyl(0.3, 0.3, 0.9, std(["#8a2a22", "#3a4a5a"][i % 2], 0.5, 0.4), 14); b.position.set(-6 + (i % 3) * 0.7, 0.45, 1 + Math.floor(i / 3) * 0.7); Y.add(b); }
    const pipe = cyl(0.25, 0.25, 30, std("#7a7468", 0.5, 0.5), 12); pipe.rotation.z = Math.PI / 2; pipe.position.set(0, 3, -12); Y.add(pipe);
    this.greenGas = new Smoke(22, [-4, 0.3, -2.5], [4, 4, 3], "#b8dc6a", 0.5, [1.2, 2.6], 0.12, 31); Y.add(this.greenGas.group);
    for (const w of this.workers) Y.add(w.root);
    const yf = new THREE.PointLight("#ffd0a0", 30, 16, 1.3); yf.position.set(4, 2.6, 8); Y.add(yf); const yg = new THREE.PointLight("#c8f07a", 10, 8, 1.4); yg.position.set(0, 1.5, 1); Y.add(yg);
    // smog + exhaust
    this.smog = new Smoke(40, [-8, 0.5, -60], [8, 9, 18], "#8a8070", 0.45, [4, 8], 0.03, 7); S.add(this.smog.group);
    this.exhaust = new Smoke(10, [0, 0, 0], [0.6, 1.2, 0.6], "#6a6660", 0.6, [0.4, 0.9], 0.25, 13); S.add(this.exhaust.group);
    for (const c of [...this.walkers, ...this.kids]) S.add(c.root);
    // light: rig is re-tuned per light (dusk smog vs clean day) in setStreetLight
    this.sunA = new THREE.DirectionalLight("#ffc890", 2.6); this.sunA.castShadow = true; this.sunA.shadow.mapSize.set(2048, 2048);
    const sc = this.sunA.shadow.camera as THREE.OrthographicCamera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 150;
    S.add(this.sunA, this.sunA.target);
    this.hemiA = new THREE.HemisphereLight("#a898b8", "#3a3028", 0.9); S.add(this.hemiA);
  }
  setStreetLight(kind: "dusk" | "day", cx: number, cz: number) {
    const s = this.sunA;
    if (kind === "dusk") { s.color.set("#ffb880"); s.intensity = 2.4; s.position.set(cx - 25, 10, cz - 30); this.hemiA.color.set("#a898b8"); this.hemiA.intensity = 0.9; }
    else { s.color.set("#fff4e0"); s.intensity = 2.9; s.position.set(cx + 18, 26, cz + 14); this.hemiA.color.set("#b8d0f0"); this.hemiA.intensity = 0.75; }
    s.target.position.set(cx, 0, cz);
  }

  // ---------------- B: clean room ----------------
  private buildClean() {
    const S = this.sets.B;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { noiseFill(g, w, h, "#e4e8ec", 6, 800, 4); g.strokeStyle = "rgba(120,130,140,0.4)"; g.lineWidth = 2; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [3, 3]), roughness: 0.35 }));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { noiseFill(g, w, h, "#eef0f2", 5, 500, 6); g.strokeStyle = "rgba(140,150,160,0.5)"; g.lineWidth = 3; for (let i = 0; i < w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } }, [3, 1]), roughness: 0.6, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), wm); back.position.set(0, 1.8, -3.5); S.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4.5, 1.8, 1); S.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std("#f4f6f8", 0.8, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.6, 1); S.add(ceil);
    for (const x of [-1.8, 0, 1.8]) for (const z of [-1.5, 1, 3.5]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), emissive("#f4fbff", 2.4)); p.rotation.x = Math.PI / 2; p.position.set(x, 3.58, z); S.add(p); }
    // steel bench + glass hood
    const steel = std("#c8ccd2", 0.25, 0.8);
    S.add(at(rbox(2.6, 0.06, 1.0, steel, 0.02), 0, 0.92, 0)); S.add(at(rbox(2.5, 0.86, 0.9, std("#e8eaee", 0.4, 0.2), 0.03), 0, 0.45, 0));
    const hood = new THREE.Group(); hood.position.set(0, 0, -3.1); S.add(hood);
    hood.add(at(rbox(2.2, 1.0, 0.8, std("#e0e4e8", 0.4, 0.3), 0.04), 0, 0.5, 0)); hood.add(at(rbox(2.2, 0.8, 0.8, std("#e0e4e8", 0.4, 0.3), 0.04), 0, 2.4, 0));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.0), new THREE.MeshStandardMaterial({ color: "#d8ecff", roughness: 0.05, transparent: true, opacity: 0.3 })); gl.position.set(0, 1.5, 0.42); hood.add(gl);
    for (let i = 0; i < 5; i++) { const b = beaker(["#e4f4ff", "#bfe8ff"][i % 2], 0.14); b.position.set(-0.7 + i * 0.35, 1.0, 0); hood.add(b); }
    // tray + meteorite
    const tray = rbox(0.5, 0.03, 0.36, std("#e8ecf0", 0.15, 0.9), 0.01); tray.position.set(0.35, 0.965, 0.1); S.add(tray);
    this.meteor = meteorite(0.13); this.meteor.position.set(0.35, 1.06, 0.1); S.add(this.meteor);
    const gB = gauge(); gB.g.position.set(-0.75, 0.95, -0.15); S.add(gB.g); this.needleB = gB.needle;
    const spot = new THREE.SpotLight("#ffffff", 18, 6, 0.5, 0.6, 1.2); spot.position.set(0.4, 2.8, 1.2); spot.target.position.set(0.35, 1.0, 0.1); S.add(spot, spot.target);
    S.add(new THREE.HemisphereLight("#f4f8ff", "#c8ccd2", 1.4));
    const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(2, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); S.add(key);
    S.add(this.pattersonW.root);
  }

  // ---------------- C: dusty lab ----------------
  private buildLab() {
    const S = this.sets.C;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#6a5040", 14, 1500, 51); g.strokeStyle = "rgba(30,20,14,0.5)"; g.lineWidth = 3; for (let i = 0; i < w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [4, 4]), roughness: 0.6 }));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#c8c0a8", 16, 2500, 61); g.fillStyle = "#4a4a3a"; g.fillRect(0, h * 0.7, w, h * 0.3); }, [3, 1]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); back.position.set(0, 2.2, -4); S.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); left.rotation.y = Math.PI / 2; left.position.set(-5, 2.2, 2); S.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); right.rotation.y = -Math.PI / 2; right.position.set(5, 2.2, 2); S.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#d8d0bc", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.4, 2); S.add(ceil);
    for (const x of [-2.6, 2.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), emissive("#f0e0c0", 2.0)); w.position.set(x, 2.5, -3.98); S.add(w); for (const dx of [-0.45, 0.45]) S.add(at(box(0.06, 2.2, 0.06, std("#e0d8c4", 0.6)), x + dx, 2.5, -3.95)); S.add(at(box(1.8, 0.06, 0.06, std("#e0d8c4", 0.6)), x, 2.5, -3.95)); }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), std("#5a3a24", 0.6)); door.rotation.y = -Math.PI / 2; door.position.set(4.98, 1.2, 3.2); S.add(door);
    const r = rng(7); const shelfM = std("#5a3e28", 0.7);
    for (let k = 0; k < 3; k++) { S.add(at(box(0.35, 0.05, 5, shelfM), -4.8, 1.6 + k * 0.6, 0.5)); for (let i = 0; i < 12; i++) { const b = bottle(["#5a3414", "#2a5a3a", "#3a4a7a", "#7a2a2a"][Math.floor(r() * 4)], 0.18 + r() * 0.1); b.position.set(-4.8, 1.63 + k * 0.6, -1.7 + i * 0.38); S.add(b); } }
    const top = std("#2a2420", 0.45);
    const bench = (x: number, z: number, w: number, d: number) => { S.add(at(rbox(w, 0.08, d, top, 0.02), x, 0.92, z)); S.add(at(rbox(w - 0.1, 0.86, d - 0.1, new THREE.MeshStandardMaterial({ map: plankTex("#7a5634", [3, 1], 17, 8), roughness: 0.8 }), 0.03), x, 0.45, z)); };
    bench(0, 0, 3.2, 1.1); bench(0, -3.4, 7, 0.9);
    const bu = burner(); bu.position.set(-0.9, 0.96, 0.05); S.add(bu);
    const fl = flask("#c8c0a0", 0.1, 0.2); fl.position.set(-0.9, 1.2, 0.05); S.add(fl);
    for (let i = 0; i < 4; i++) { const b = beaker(["#c8d8e0", "#e0d8b0", "#d8c8c8", "#d0e0c0"][i], 0.12 + (i % 2) * 0.05); b.position.set(-1.35 + (i % 2) * 0.2, 0.96, -0.3 + Math.floor(i / 2) * 0.3); S.add(b); }
    const gC = gauge(); gC.g.position.set(0.85, 0.96, -0.2); S.add(gC.g); this.needleC = gC.needle;
    for (let i = 0; i < 5; i++) { const p = paperWith("none", 0.22, 0.3); p.rotation.set(-Math.PI / 2, 0, (r() - 0.5) * 0.8); p.position.set(0.0 + (r() - 0.5) * 0.6, 0.965 + i * 0.002, 0.3 + (r() - 0.5) * 0.2); S.add(p); }
    this.crumple = sph(0.06, std("#efe7d2", 0.9), 8, 6); (this.crumple.geometry as THREE.BufferGeometry).scale(1, 0.85, 1.1); S.add(this.crumple);
    this.meteorC = meteorite(0.1); S.add(this.meteorC);
    for (let i = 0; i < 10; i++) { const f = i % 2 ? flask(["#a0a890", "#9ab0b8", "#c0b090"][i % 3], 0.07) : beaker(["#c8b0a0", "#d8e0e4"][i % 2], 0.14); f.position.set(-3 + i * 0.65, 0.96, -3.5); S.add(f); }
    const hood = rbox(1.4, 1.6, 0.8, std("#6a4a30", 0.7), 0.04); hood.position.set(3.5, 1.8, -3.5); S.add(hood);
    // dust everywhere: grey motes in the lamp light
    this.dust = new Smoke(34, [-2.5, 0.6, -2.5], [2.5, 3.2, 2.5], "#b8b0a0", 0.35, [0.25, 0.7], 0.03, 71); S.add(this.dust.group);
    // grey specks for the hands (attached in story)
    const lm = leadMat(); for (let i = 0; i < 8; i++) { const s = sph(0.014, lm, 8, 6); this.handSpecks.push(s); }
    S.add(this.patterson.root, this.oilman.root);
    const sun = new THREE.DirectionalLight("#f4e8d0", 1.6); sun.position.set(2, 8, -12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 40;
    sun.target.position.set(0, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#d8dce4", "#4a3a2a", 0.7));
    this.labLamp = new THREE.PointLight("#ffd29a", 10, 6, 1.3); this.labLamp.position.set(0.3, 2.6, 1.0); S.add(this.labLamp);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.25, 20, 1, true), std("#2a4a3a", 0.5, 0.3, { side: THREE.DoubleSide })); lampShade.position.set(0.3, 2.9, 0.4); S.add(lampShade);
    S.add(at(cyl(0.006, 0.006, 1.4, std("#222", 0.5), 4), 0.3, 3.7, 0.4));
    const bulb = sph(0.06, emissive("#fff0c0", 5)); bulb.position.set(0.3, 2.82, 0.4); S.add(bulb);
  }

  // ---------------- D: campus ----------------
  private buildCampus() {
    const S = this.sets.D;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => noiseFill(g, w, h, "#5a8a3a", 26, 6000, 81), [60, 60]), roughness: 0.95 }));
    lawn.rotation.x = -Math.PI / 2; S.add(lawn);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 40), std("#c8bca0", 0.9)); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 8); S.add(path);
    const H = hall(); H.position.set(0, 0, -12); S.add(H);
    const r = rng(5);
    for (let i = 0; i < 10; i++) { const p = palm(7 + r() * 4, i + 11); const sx = i % 2 ? 1 : -1; p.position.set(sx * (4 + Math.floor(i / 2) * 1.2 + r()), 0, -4 + Math.floor(i / 2) * 5 + r() * 2); S.add(p); }
    for (let i = 0; i < 6; i++) { const b = sph(0.6 + r() * 0.4, std("#3e6e30", 0.85), 12, 8); b.position.set(-12 + i * 4.5, 0.3, -6.5); b.scale.y = 0.7; S.add(b); }
    const mountains = new THREE.Mesh(new THREE.ConeGeometry(160, 120, 6), std("#6a7a8a", 0.95)); mountains.position.set(-40, 50, -260); S.add(mountains);
    const m2 = mountains.clone(); m2.position.set(140, 40, -300); m2.scale.set(1.3, 0.8, 1); S.add(m2);
    this.case_ = briefcase(); S.add(this.case_);
    S.add(this.patterson.root);
    const sun = new THREE.DirectionalLight("#fff2dc", 2.8); sun.position.set(16, 24, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 100;
    sun.target.position.set(0, 0, 4); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#a8c8f0", "#4a5a2a", 0.6));
  }

  // ---------------- E: dark stage ----------------
  private buildDark() {
    const S = this.sets.E;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), std("#1a1418", 0.9)); floor.rotation.x = -Math.PI / 2; floor.position.x = 30; S.add(floor);
    // globe + stars
    this.earth = globe(1.2); this.earth.g.position.set(...E_GLOBE); S.add(this.earth.g);
    const sr = rng(3); const starM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2.2) });
    for (let i = 0; i < 160; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03 + sr() * 0.04, 6, 4), starM); s.position.set((sr() - 0.5) * 40, -4 + sr() * 24, -14 - sr() * 10); s.layers.set(NOINK); S.add(s); }
    const gk = new THREE.DirectionalLight("#fff0dc", 3.2); gk.position.set(-4, 3, 5); gk.target.position.set(...E_GLOBE); S.add(gk, gk.target);
    const gr = new THREE.PointLight("#6aa8ff", 14, 8, 1.4); gr.position.set(3, 2.5, -2); S.add(gr);
    // bones on pedestals
    const B = new THREE.Group(); B.position.x = E_BONES; S.add(B);
    const ped = std("#2a2a34", 0.4, 0.3);
    for (const x of [-0.45, 0.45]) B.add(at(rbox(0.6, 0.16, 0.6, ped, 0.04), x, 0.08, 0));
    const b1 = bone("#e8dcbc"); b1.rotation.z = Math.PI / 2; b1.position.set(-0.45, 1.13, 0); B.add(b1);
    const b2 = bone("#e0d8c4"); b2.rotation.z = Math.PI / 2; b2.position.set(0.45, 1.13, 0); B.add(b2);
    const lm = leadMat(); const rr = rng(8);
    for (let i = 0; i < 90; i++) { const s = sph(0.026 + rr() * 0.018, lm, 8, 6); const u = rr(); const a = (rr() - 0.5) * Math.PI * 1.3; const x = -0.75 + u * 1.5; const end = Math.abs(x) > 0.6; const rad = end ? 0.17 : 0.13; const zc = end ? (rr() > 0.5 ? 0.11 : -0.11) : 0; s.position.set(x, Math.sin(a) * rad, zc + Math.cos(a) * rad); b2.add(s); this.specks.push(s); }
    const bk = new THREE.SpotLight("#fff4e0", 40, 10, 0.6, 0.5, 1.3); bk.position.set(0.3, 4.0, 3.0); bk.target.position.set(0, 1.1, 0); B.add(bk, bk.target);
    const bf = new THREE.PointLight("#c8d8ff", 6, 8, 1.4); bf.position.set(0, 2.2, 3.2); B.add(bf);
    // press table: Midgley + bowl + reporters
    const P = new THREE.Group(); P.position.x = E_PRESS; S.add(P);
    P.add(at(rbox(1.8, 0.06, 0.8, std("#5a3a24", 0.45), 0.02), 0, 0.78, 0)); P.add(at(rbox(1.7, 0.74, 0.7, std("#4a2e1e", 0.6), 0.03), 0, 0.37, 0));
    this.bowl = new THREE.Group(); this.bowl.position.set(0, 0.81, 0.05); P.add(this.bowl);
    const bw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std("#e8ecf0", 0.15, 0.8, { side: THREE.DoubleSide })); bw.position.y = 0.17; this.bowl.add(bw);
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), std("#c84a2a", 0.1, 0.2, { emissive: "#3a0a00" })); liq.rotation.x = -Math.PI / 2; liq.position.y = 0.09; this.bowl.add(liq);
    for (let i = 0; i < 8; i++) { const d = sph(0.018, std("#d85a3a", 0.1, 0.2), 8, 6); d.visible = false; P.add(d); this.splash.push(d); }
    for (let i = 0; i < 3; i++) { const b = bottle("#8a2a1a", 0.26); b.position.set(-0.6 + i * 0.12, 0.81, -0.15); P.add(b); }
    for (let i = 0; i < 4; i++) { const pc = pressCam(); P.add(pc.g); this.cams.push(pc); }
    this.flashL = new THREE.PointLight("#fff8e8", 0, 9, 1.3); this.flashL.position.set(0, 1.9, 2.0); P.add(this.flashL);
    const pk = new THREE.SpotLight("#ffe0b0", 30, 9, 0.7, 0.5, 1.3); pk.position.set(0.5, 4, 2.5); pk.target.position.set(0, 1.2, -0.4); P.add(pk, pk.target);
    const pf = new THREE.PointLight("#8aa0d8", 4, 8, 1.4); pf.position.set(-2.5, 2, 1.5); P.add(pf);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), std("#3a1e22", 0.85)); banner.position.set(0, 1.9, -1.6); P.add(banner);
    // sick bed
    const Bd = new THREE.Group(); Bd.position.x = E_BED; S.add(Bd);
    const bedM = bed(); bedM.rotation.y = -Math.PI / 2; Bd.add(bedM);
    this.thermo = cyl(0.013, 0.013, 0.17, std("#f4f8fa", 0.2, 0.3), 8); S.add(this.thermo);
    const bl = new THREE.PointLight("#9ab8e8", 7, 6, 1.4); bl.position.set(-1.2, 2.4, 1.6); Bd.add(bl);
    const bw2 = new THREE.PointLight("#ffd8a0", 3, 4, 1.5); bw2.position.set(1.4, 1.3, 0.8); Bd.add(bw2);
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), std("#3a4a5a", 0.9)); curtain.position.set(0, 1.5, -1.6); Bd.add(curtain);
    // contract desk
    const D = new THREE.Group(); D.position.x = E_DESK; S.add(D);
    D.add(at(rbox(1.6, 0.06, 0.8, std("#4a2e1e", 0.5), 0.02), 0, 0.78, 0)); D.add(at(rbox(1.5, 0.74, 0.7, new THREE.MeshStandardMaterial({ map: plankTex("#5a3a24", [2, 1], 5, 6), roughness: 0.75 }), 0.03), 0, 0.37, 0));
    const lamp = deskLamp(); lamp.position.set(-0.65, 0.81, -0.15); D.add(lamp);
    const dl = new THREE.PointLight("#ffd8a0", 7, 4, 1.4); dl.position.set(-0.5, 1.2, 0.2); D.add(dl);
    const dfl = new THREE.PointLight("#ffe8c8", 4, 5, 1.5); dfl.position.set(0.6, 1.9, 1.4); D.add(dfl);
    this.paperL = paperWith("none", 0.2, 0.42); this.paperR = paperWith("none", 0.2, 0.42); S.add(this.paperL, this.paperR);
    const dbk = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), std("#2e2a2a", 0.9)); dbk.position.set(0, 1.5, -1.8); D.add(dbk);
    // panel table
    const Pn = new THREE.Group(); Pn.position.x = E_PANEL; S.add(Pn);
    const lt = longTable(4.2); Pn.add(lt);
    for (let i = 0; i < 4; i++) { const c = chair(); c.position.set(-1.6 + i * 1.0, 0, -0.75); Pn.add(c); const gw = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), std("#d8eef8", 0.05, 0.2, { transparent: true, opacity: 0.6 })); gw.position.set(-1.6 + i * 1.0 + 0.2, 0.9, 0.1); Pn.add(gw); }
    this.panelChair = chair("#6a4a30"); Pn.add(this.panelChair);
    const pp = new THREE.PointLight("#ffe0c0", 9, 5, 1.4); pp.position.set(1.8, 2.2, -0.6); Pn.add(pp);
    const pk2 = new THREE.SpotLight("#ffe8c8", 34, 10, 0.8, 0.5, 1.3); pk2.position.set(0.5, 4.2, 3.2); pk2.target.position.set(0, 1, -0.5); Pn.add(pk2, pk2.target);
    const pnb = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.4), new THREE.MeshStandardMaterial({ map: ctex(256, 128, (g, w, h) => { noiseFill(g, w, h, "#4a3a32", 10, 900, 3); g.fillStyle = "rgba(0,0,0,0.25)"; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); }, [3, 1]), roughness: 0.85 })); pnb.position.set(0, 1.7, -1.9); Pn.add(pnb);
    for (const c of [this.midgley, this.oilman, ...this.reporters, ...this.panel]) S.add(c.root);
    S.add(new THREE.HemisphereLight("#4a4458", "#120a0c", 0.55));
  }
}
