// "His Own Blood Wasn't Allowed" (Charles Drew) - composition. One World per canvas, posed per frame from story.ts.
// Post (own postprocessing composer, rendered in useFrame priority 1):
//   render -> ink -> lens pre -> lens main -> camera motion blur -> bloom + NEUTRAL tone map + grade + contrast/sat + vignette
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, getInputProps } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, BrightnessContrastEffect, HueSaturationEffect, VignetteEffect, BlendFunction } from "postprocessing";
import { World, SET_X, SetId } from "./world";
import { InkPass, noInkFallback, NOINK } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, gradeFor } from "./grade";
import { CamMotionBlur, envMap } from "./postfx";
import { SHOTS, TOTAL, FLASH_AT, XFADE, shotA, shotB, shotIndexAt, camFor, Light, FPS } from "./story";

export const DREW_FRAMES = TOTAL;

type LookDef = { top: string; hor: string; gnd: string; fog: string; near: number; far: number; env: number; exposure: number };
const LOOKS: Record<Light, LookDef> = {
  sun: { top: "#5a9ae8", hor: "#cfe6fa", gnd: "#9ac87a", fog: "#d4e8f8", near: 40, far: 260, env: 0.7, exposure: 0.98 },
  room: { top: "#fff4e0", hor: "#fff8ee", gnd: "#c8a070", fog: "#fff4e4", near: 30, far: 120, env: 0.65, exposure: 0.97 },
  church: { top: "#fff4e0", hor: "#fff8ee", gnd: "#d8c8a8", fog: "#fff4e4", near: 30, far: 120, env: 0.7, exposure: 0.97 },
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 top,hor,gnd; varying vec3 vD; void main(){ float y=vD.y; vec3 c = y>0.0 ? mix(hor,top,pow(clamp(y,0.0,1.0),0.55)) : mix(hor,gnd,pow(clamp(-y,0.0,1.0),0.35)); gl_FragColor=vec4(c,1.0); }`,
});

/** owner 12-05: thin bars (window mullions, rails, wires, poles) got a 1-3 px ink band that popped on and off as the
 * camera crept ("the window lines flicker"). Long thin set meshes (2nd-largest size <= 0.12 m and >= 6x longer, e.g. 0.08 x 0.1 x 2.9 m mullions) skip
 * the ink pass; characters and chunky props keep their outlines. */
function thinNoInk(w: World) {
  const cast = new Set<THREE.Object3D>(); for (const c of w.cast) c.root.traverse((o) => cast.add(o));
  const sc = new THREE.Vector3(), sz = new THREE.Vector3();
  w.root.updateWorldMatrix(true, true);
  w.root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || cast.has(m) || !m.geometry) return;
    m.geometry.computeBoundingBox(); m.geometry.boundingBox!.getSize(sz); m.getWorldScale(sc);
    const d = [Math.abs(sz.x * sc.x), Math.abs(sz.y * sc.y), Math.abs(sz.z * sc.z)].sort((a, b) => a - b);
    if (d[1] <= 0.12 && d[2] >= 6 * d[1]) m.layers.set(NOINK);
  });
}

const toggles = () => ({ ink: true, lens: true, mb: true, ...((getInputProps() as { post?: Record<string, boolean> }).post ?? {}) });

const Inner: React.FC<{ idx: number }> = ({ idx }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const on = useMemo(toggles, []);
  const W = useMemo(() => { const w = new World(); thinNoInk(w); return w; }, []);
  const sky = useMemo(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat.clone()); m.layers.set(NOINK); m.renderOrder = -10; m.frustumCulled = false; return m; }, []);
  const envs = useMemo(() => {
    const o: Partial<Record<Light, THREE.Texture>> = {};
    for (const k of Object.keys(LOOKS) as Light[]) { const L = LOOKS[k]; o[k] = envMap(gl, L.top, L.hor, L.gnd, "#fff4e0"); }
    return o as Record<Light, THREE.Texture>;
  }, [gl]);
  const prevCam = useMemo(() => new THREE.PerspectiveCamera(), []);
  const fill = useMemo(() => new THREE.PointLight("#fff6ec", 2, 7, 1.0), []);
  const fx = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const ink = new InkPass(scene, cam);
    const lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 });
    const mb = new CamMotionBlur();
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.55, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    const grade = new GradeEffect(GRADES.day, 1);
    const bc = new BrightnessContrastEffect({ brightness: 0.04, contrast: 0.1 }); // owner 12-03: brighter
    const hs = new HueSaturationEffect({ saturation: 0.16 }); // owner 12-03: more vivid colour
    const vig = new VignetteEffect({ offset: 0.3, darkness: 0.32 }); // owner 12-03: light vignette only
    const comp = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    comp.addPass(new RenderPass(scene, cam));
    if (on.ink) comp.addPass(ink);
    if (on.lens) { comp.addPass(new EffectPass(cam, lens.pre)); comp.addPass(new EffectPass(cam, lens.main)); }
    if (on.mb) comp.addPass(new EffectPass(cam, mb));
    comp.addPass(new EffectPass(cam, bloom, tone, grade, bc, hs, vig));
    return { comp, ink, lens, mb, grade };
  }, [camera, scene, gl, on]);
  useFrame(() => { const c = gl.domElement; fx.comp.setSize(c.width / gl.getPixelRatio(), c.height / gl.getPixelRatio(), false); fx.comp.render(); }, 1);

  // ---------- pose the world for this frame ----------
  const s = SHOTS[idx];
  const L = LOOKS[s.light];
  for (const k of Object.keys(W.sets) as SetId[]) W.sets[k].visible = k === s.set;
  // reset per-shot state
  for (const c of W.cast) { c.root.visible = false; c.root.position.y = 0; }
  for (const o of [W.held, W.heldB, W.diploma, W.mortar, W.badBottle, W.letter, W.stampMark, ...W.pair, ...W.carried]) o.visible = false;
  W.stampO.visible = true; W.stampO.position.set(0.55, 0.8, 0.15); W.doorO.leaf.rotation.y = 0;
  W.truck.g.visible = true; W.truck.g.position.set(0, 0, 3.6); W.truck.setRoll(0);
  W.shipH.position.set(0, -0.4, 0); W.shipH.rotation.set(0, 0, 0);
  ((W.sea.material as THREE.MeshStandardMaterial).map as THREE.Texture).offset.set(f * 0.0004, f * 0.0002);
  W.steam.update(f * 1.0, 0.7);
  if (s.set === "A") { const cc = camFor(idx, f, false); W.setStreetLight(cc.look[0] * 0.6 + cc.pos[0] * 0.4, cc.look[2] * 0.6 + cc.pos[2] * 0.4); }
  s.stage(W, f - shotA(s), f);
  for (const c of W.cast) if (c.root.visible && c.root.parent !== W.sets[s.set]) W.sets[s.set].add(c.root);
  { // hide street lamps / trees that sit within 1.6 m of the lens ray (in front of the look point) or 2 m of the lens
    const cc = camFor(idx, f, false), ox = SET_X[s.set];
    const P = new THREE.Vector2(cc.pos[0] - ox, cc.pos[2]), Q = new THREE.Vector2(cc.look[0] - ox, cc.look[2]);
    const d = Q.clone().sub(P), L2 = Math.max(1e-6, d.lengthSq());
    for (const o of W.sets[s.set].children) if (o.userData.cull) {
      const X = new THREE.Vector2(o.position.x, o.position.z); const u = Math.max(0, Math.min(1, X.clone().sub(P).dot(d) / L2));
      const near = X.distanceTo(P.clone().addScaledVector(d, u));
      o.visible = !(X.distanceTo(P) < 2.2 || (u > 0 && u < 1 && near < 1.6));
    }
  }
  // look
  const sm = sky.material as THREE.ShaderMaterial;
  sm.uniforms.top.value.set(L.top); sm.uniforms.hor.value.set(L.hor); sm.uniforms.gnd.value.set(L.gnd);
  scene.fog = new THREE.Fog(L.fog, L.near, L.far);
  scene.environment = envs[s.light]; (scene as any).environmentIntensity = L.env;
  scene.background = null;
  gl.toneMappingExposure = L.exposure;
  gradeFor(fx.grade, "day");
  // camera
  const cam = camera as THREE.PerspectiveCamera;
  const c = camFor(idx, f, true);
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll); cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  fill.position.copy(cam.position).add(new THREE.Vector3(0, 0.25, 0)); fill.intensity = s.set === "A" || s.set === "H" ? 1.2 : 0.95;
  // motion blur: camera base (no kicks) at f-1 vs f, only inside the same shot and not while tracking a subject
  const cb = camFor(idx, f, false), pb = camFor(idx, f - 1, false);
  const curB = cam.clone(); curB.position.set(...cb.pos); curB.lookAt(...cb.look); curB.rotateZ(cb.roll); curB.fov = cb.fov; curB.updateProjectionMatrix();
  prevCam.copy(curB); prevCam.position.set(...pb.pos); prevCam.up.set(0, 1, 0); prevCam.lookAt(...pb.look); prevCam.rotateZ(pb.roll); prevCam.fov = pb.fov; prevCam.updateProjectionMatrix();
  fx.mb.setCams(curB, prevCam, f - 1 >= shotA(s) && !c.track);
  // lens
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  const fp = s.focus ? new THREE.Vector3(s.focus[0] + SET_X[s.set], s.focus[1], s.focus[2]) : new THREE.Vector3(...c.look);
  fx.lens.focus = Math.max(0.2, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = s.dof ?? 0;
  noInkFallback(W.root);
  return (<>
    <primitive object={W.root} dispose={null} />
    <primitive object={sky} dispose={null} />
    <primitive object={fill} dispose={null} />
  </>);
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const View: React.FC<{ idx: number; alpha: number }> = ({ idx, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 1500 }}>
      <Inner idx={idx} />
    </ThreeCanvas>
  </AbsoluteFill>
);

const layersAt = (f: number): { idx: number; alpha: number }[] => {
  const i = shotIndexAt(f);
  for (let j = 1; j < SHOTS.length; j++) {
    const x = XFADE[SHOTS[j].id]; if (!x) continue;
    const a = shotA(SHOTS[j]);
    if (f >= a - x / 2 && f < a + x / 2) return [{ idx: j - 1, alpha: 1 }, { idx: j, alpha: (f - (a - x / 2) + 1) / (x + 1) }];
  }
  return [{ idx: i, alpha: 1 }];
};

export const DrewShort: React.FC = () => {
  const f = useCurrentFrame();
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {layersAt(f).map((l, k) => <View key={k ? "over" : "base"} idx={l.idx} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};
