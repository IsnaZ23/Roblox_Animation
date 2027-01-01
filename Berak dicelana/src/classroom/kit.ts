// Shared building blocks (roblox-reels style): 3-step toon materials, inverted-hull black ink outlines,
// unlit canvas signs/blackboard textures, and comic pop-in stickers.
import * as THREE from "three";

export const INK = "#0b0a0c";

const grad = (() => {
  const d = new Uint8Array([96, 96, 96, 255, 182, 182, 182, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const matCache = new Map<string, THREE.Material>();
export const toon = (color: string, emissive = 0) => {
  const k = `${color}|${emissive}`;
  if (!matCache.has(k)) {
    const m = new THREE.MeshToonMaterial({ color, gradientMap: grad });
    if (emissive > 0) {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = emissive;
    }
    matCache.set(k, m);
  }
  return matCache.get(k)!;
};

export const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** Inverted-hull outline with uniform world thickness t */
export const ink = (m: THREE.Mesh, w: number, h: number, d: number, t = 0.04) => {
  const o = new THREE.Mesh(m.geometry, inkMat);
  o.scale.set(1 + (2 * t) / w, 1 + (2 * t) / h, 1 + (2 * t) / d);
  o.castShadow = false;
  o.receiveShadow = false;
  m.add(o);
  return m;
};

const boxGeo = new Map<string, THREE.BoxGeometry>();
export const geo = (w: number, h: number, d: number) => {
  const k = `${w}|${h}|${d}`;
  if (!boxGeo.has(k)) boxGeo.set(k, new THREE.BoxGeometry(w, h, d));
  return boxGeo.get(k)!;
};

export const box = (
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: string | THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  t: number | false = 0.04
) => {
  const mat = typeof color === "string" ? toon(color) : color;
  const m = new THREE.Mesh(geo(w, h, d), mat as THREE.Material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (t !== false) ink(m, w, h, d, t);
  parent.add(m);
  return m;
};

export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

export type Sticker = {
  sprite: THREE.Sprite;
  at: number;
  dur: number;
  size: number;
  aspect: number;
  shake?: number;
  follow?: () => THREE.Vector3;
  basePos?: THREE.Vector3;
};

export const makeSticker = (
  text: string,
  fill: string,
  size: number,
  at: number,
  dur: number,
  pos: THREE.Vector3 | (() => THREE.Vector3),
  shake = 0
): Sticker => {
  const long = text.length > 8;
  const W = long ? 1024 : 512;
  const H = 256;
  const fontPx = text.length > 12 ? 96 : text.length > 6 ? 120 : 164;
  const tex = canvasTex(W, H, (g) => {
    g.font = `900 ${fontPx}px "Segoe UI Black", "Arial Black", Impact, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.fillStyle = INK;
    g.fillText(text, W / 2 + 10, H / 2 + 12);
    g.strokeStyle = INK;
    g.lineWidth = 26;
    g.strokeText(text, W / 2, H / 2);
    g.fillStyle = fill;
    g.fillText(text, W / 2, H / 2);
  });
  const mat = new THREE.SpriteMaterial({
    map: tex,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const s = new THREE.Sprite(mat);
  s.renderOrder = 999;
  const basePos = typeof pos !== "function" ? pos.clone() : undefined;
  if (basePos) s.position.copy(basePos);
  return {
    sprite: s,
    at,
    dur,
    size,
    aspect: W / H,
    shake,
    follow: typeof pos === "function" ? pos : undefined,
    basePos,
  };
};

export const poseSticker = (s: Sticker, f: number) => {
  const t = f - s.at;
  const on = t >= 0 && t < s.dur;
  s.sprite.visible = on;
  if (!on) return;
  if (s.follow) s.sprite.position.copy(s.follow());
  else if (s.basePos) s.sprite.position.copy(s.basePos);
  const pop = t < 3 ? 0.55 + (0.65 * t) / 3 : t < 6 ? 1.2 - (0.2 * (t - 3)) / 3 : 1;
  const out = s.dur - t < 4 ? (s.dur - t) / 4 : 1;
  const k = s.size * pop * out;
  s.sprite.scale.set(k * s.aspect, k, 1);
  s.sprite.position.y += Math.sin(t * 0.3) * 0.04 * s.size;
  if (s.shake) {
    s.sprite.position.x += Math.sin(t * 1.9) * s.shake;
    s.sprite.position.y += Math.cos(t * 2.3) * s.shake * 0.7;
  }
};

export const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

export const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
