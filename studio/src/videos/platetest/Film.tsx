// Look test (owner 12-06): a realistic Blender Cycles background plate + our 3D cartoon characters on top.
// This composition renders ONLY the characters on a transparent background, with the camera matched to the plate
// (shorts/plates/lab_plate.py CAM). Holdout meshes (bench, front bottles) write depth but no colour, so the plate's
// foreground correctly covers the characters; a shadow-catcher floor adds contact shadows.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose } from "../drew/char3d";
import { talkAt } from "../drew/words";

export const OFFSET = 300; // episode frame where this test starts (10.0 s: the nurse's line)
export const PLATETEST_FRAMES = 290;
const CAM = { pos: [0.35, 1.45, 2.9] as const, look: [0.4, 1.12, -0.7] as const, fov: 42 };
const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };

const Inner: React.FC = () => {
  const f = useCurrentFrame() + OFFSET;
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const drew = new Char3D({ skin: "#9a6a48", hair: "#140e0c", hairStyle: "crew", moustache: true, shirt: "#f4f6fa", coat: "#ffffff", pants: "#3a3e4e", tie: "#8a1a2a", shoes: "#2a1a14" });
    const nurse = new Char3D({ skin: "#c89068", hair: "#3a2216", bun: true, shirt: "#ffffff", vest: "#f4f6fa", skirt: "#ffffff", pants: "#f0f0f0", noTie: true, nurseCap: true, shoes: "#f4f4f4" });
    root.add(drew.root, nurse.root);
    root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; } });
    // holdouts = the plate's foreground: bench (top 0.9, x +-1.25, z +-0.48) and the four front bottles
    const hold = new THREE.MeshBasicMaterial({ colorWrite: false });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 0.96), hold); bench.position.set(0, 0.45, 0); bench.renderOrder = -1; root.add(bench);
    for (const x of [-0.08, 0.06, 0.76, 0.9]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 20), hold); b.position.set(x, 0.9 + 0.12, 0.3); b.renderOrder = -1; root.add(b); }
    // shadow catcher floor + back wall
    const sh = new THREE.ShadowMaterial({ opacity: 0.28 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    // light matched to the plate: window light from the left, soft fill from the camera side, sky hemisphere
    const key = new THREE.DirectionalLight("#fff4e6", 2.2); key.position.set(-4, 3.2, 1.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -3; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.1); fill.position.set(0.8, 2.4, 4); root.add(fill);
    root.add(new THREE.HemisphereLight("#e4f2ff", "#9ac8b8", 1.0));
    return { root, drew, nurse };
  }, []);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...CAM.pos); cam.lookAt(...CAM.look); cam.fov = CAM.fov; cam.near = 0.05; cam.far = 100; cam.updateProjectionMatrix();
  // staging: nurse (right) speaks first, Drew (left) answers; they turn to each other on turn changes
  const nTalk = talkAt("NURSE", f), dTalk = talkAt("DREW", f);
  const dK = sstep((f - 472) / 10); // Drew lifts a finger on "one way"
  const nurseP: Pose = { x: 0.85, z: -0.75, yaw: -0.35, headYaw: -0.25 + (f > 452 ? -0.1 : 0), expr: f < 450 ? "nervous" : "curious", talk: nTalk, handR: [0.05, 1.0 + nTalk * 0.03, 0.42], handL: [-0.2, 0.95, 0.28], blink: blinkAt(f, 7) };
  const drewP: Pose = { x: -0.05, z: -0.75, yaw: 0.32, headYaw: 0.15, expr: f < 450 ? "curious" : f < 520 ? "stern" : "smile", talk: dTalk, handR: [0.3, 1.0 + dK * 0.3, 0.28], handL: [-0.2, 0.95, 0.3], blink: blinkAt(f, 2) };
  S.nurse.pose(nurseP); S.drew.pose(drewP);
  return <primitive object={S.root} dispose={null} />;
};

export const PlateTest: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 42, near: 0.05, far: 100 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
