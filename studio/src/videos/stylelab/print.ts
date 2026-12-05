// "3D print comic" look (owner 12-05: a style of our own, not the generic Pixar-ish / AI look on Shorts).
// Built from the research notes in shorts/STYLE_GUIDE.md (Spider-Verse comp tools: halftone in the light falloff,
// hatching in shadows, chromatic offset; Blender Studio "Wing It!": flat base colours, simplified shadows, paper grain;
// Gurney "Color and Light": coloured (cool) shadows, warm light).
//  1. patchPrint(): every MeshStandardMaterial keeps its PBR lighting, then the result is re-drawn as print:
//     lit band = albedo x warm light; shadow band = albedo x cool violet; a hard terminator; halftone dots of the
//     shadow ink across the light falloff (screen-space, 45 deg screen); hatching lines in deep shadow; a hard warm
//     rim on the side facing the key; small specular highlights become a clean white band.
//  2. PrintPost: paper grain (fixed in screen space), soft riso misregistration toward the frame edges.
import * as THREE from "three";
import { Effect, EffectAttribute } from "postprocessing";

export const PRINT = {
  th: 0.7,          // light/shadow terminator (lit luminance / albedo luminance)
  litCol: new THREE.Color(1.07, 1.02, 0.94),
  shadeCol: new THREE.Color(0.5, 0.48, 0.74),  // violet-blue shadow ink (never brown, never black)
  deepCol: new THREE.Color(0.34, 0.31, 0.58),
  dotPx: 9.0,        // halftone cell at 1080x1920
  rimCol: new THREE.Color(1.0, 0.86, 0.62),
};
const pxScale = { value: 1 };
export const setPrintScale = (h: number) => { pxScale.value = h / 1920; };

const CHUNK = /* glsl */ `
{
  vec3 alb = max(diffuseColor.rgb, vec3(0.002));
  float la = dot(alb, vec3(0.299, 0.587, 0.114));
  float lo = dot(outgoingLight - totalEmissiveRadiance, vec3(0.299, 0.587, 0.114));
  float L = lo / max(la, 0.03);
  float px = pDot * pScale;
  vec2 q = gl_FragCoord.xy / px; q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * q;
  float d = length(fract(q) - 0.5);
  // tone 0 (at the terminator) .. 1 (fully lit): dots shrink as the light grows
  float tone = clamp((L - pTh) / 0.75, 0.0, 1.0);
  float r = 0.56 * (1.0 - tone);
  float dots = 1.0 - smoothstep(r - 0.08, r + 0.08, d);
  vec3 lit = alb * pLit * (L > 1.55 ? 1.12 : 1.0);
  vec3 sh = alb * pShade;
  vec3 col = L > pTh ? mix(lit, sh, dots * (pRim > 0.9 ? 0.45 : 0.9)) : sh; // softer dots on characters (faces stay clean)
  // hatching in deep shadow
  float hq = (gl_FragCoord.x + gl_FragCoord.y) / (px * 0.8);
  float hatch = 1.0 - smoothstep(0.12, 0.3, abs(fract(hq) - 0.5));
  col = L < pTh * 0.45 ? mix(col, alb * pDeep, hatch * 0.85) : col;
  // hard warm rim on the silhouette
  vec3 nV = normalize(normal); vec3 vV = normalize(vViewPosition);
  float fres = 1.0 - clamp(dot(nV, vV), 0.0, 1.0);
  float rimMask = step(0.8, fres) * step(0.05, nV.y + nV.x * 0.6) * pRim;
  col = mix(col, alb * 0.35 + pRimCol * 0.85, rimMask * 0.8);
  outgoingLight = col + totalEmissiveRadiance;
}
`;

/** re-draw a standard material as print; rim = 1 for characters (hard warm rim), 0.35 for sets */
export function printMaterial(m: THREE.MeshStandardMaterial, rim = 0.35) {
  if ((m as any).__print) return;
  (m as any).__print = true;
  const emis = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01 && m.color.r + m.color.g + m.color.b < 0.05;
  if (emis || m.transparent) return; // light sources, glass, sprites stay as they are
  m.onBeforeCompile = (sh) => {
    sh.uniforms.pTh = { value: PRINT.th }; sh.uniforms.pLit = { value: PRINT.litCol }; sh.uniforms.pShade = { value: PRINT.shadeCol };
    sh.uniforms.pDeep = { value: PRINT.deepCol }; sh.uniforms.pDot = { value: PRINT.dotPx }; sh.uniforms.pScale = pxScale;
    sh.uniforms.pRim = { value: rim }; sh.uniforms.pRimCol = { value: PRINT.rimCol };
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform float pTh, pDot, pScale, pRim; uniform vec3 pLit, pShade, pDeep, pRimCol;\nvoid main() {")
      .replace("#include <opaque_fragment>", CHUNK + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "print" + rim;
  m.needsUpdate = true;
}

export function patchPrint(root: THREE.Object3D, characters: THREE.Object3D[]) {
  const cast = new Set<THREE.Object3D>(); for (const c of characters) c.traverse((o) => cast.add(o));
  root.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) printMaterial(m as THREE.MeshStandardMaterial, cast.has(mesh) ? 1 : 0.35);
  });
}

const POST_FRAG = /* glsl */ `
uniform float strength;
float h21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 c = uv - 0.5; float e = dot(c, c);
  vec2 off = c * e * 0.012 * strength;
  vec3 col = vec3(texture2D(inputBuffer, uv + off).r, inputColor.g, texture2D(inputBuffer, uv - off).b);
  vec2 p = uv * resolution / 3.0;
  float paper = vn(p) * 0.6 + vn(p * 0.23) * 0.4 + (h21(floor(uv * resolution)) - 0.5) * 0.35;
  col *= 1.0 - 0.06 * strength * paper;
  col += vec3(0.012, 0.01, 0.0) * strength; // warm paper white
  outputColor = vec4(col, inputColor.a);
}`;
export class PrintPost extends Effect {
  constructor(strength = 1) {
    super("PrintPost", POST_FRAG, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([["strength", new THREE.Uniform(strength)]]),
    });
  }
  setSize(w: number, h: number) { super.setSize(w, h); setPrintScale(h); }
}
