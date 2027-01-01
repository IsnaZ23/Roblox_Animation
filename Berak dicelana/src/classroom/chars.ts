// Original Roblox-style blocky 6-part characters with expressive drawn canvas faces, thick ink outlines,
// school uniforms, teacher outfit, and poses (sit, cover nose, point, run, duck-waddle).
import * as THREE from "three";
import { box, toon, canvasTex, geo, ink, INK } from "./kit";

export type Expr =
  | "neutral"
  | "tense_sweat"
  | "suspicious"
  | "sniff"
  | "disgusted"
  | "shocked"
  | "blush_panic"
  | "angry_yell"
  | "confused"
  | "panic"
  | "resigned";

type Mouth = "line" | "wavy" | "smirk" | "grimace" | "o" | "scream" | "frown" | "talk";

const EX: Record<
  Expr,
  {
    brow: [number, number];
    mouth: Mouth;
    eye: number;
    py: number;
    px: number;
    sweat?: number;
    blush?: boolean;
    pale?: boolean;
    greenish?: boolean;
    heavy?: boolean;
  }
> = {
  neutral: { brow: [0, 0], mouth: "line", eye: 1, py: 0, px: 0 },
  tense_sweat: { brow: [-12, 8], mouth: "wavy", eye: 0.92, py: 0, px: 0, sweat: 2, pale: true },
  suspicious: { brow: [10, -5], mouth: "smirk", eye: 0.78, py: 0, px: 8, heavy: true },
  sniff: { brow: [8, -4], mouth: "wavy", eye: 0.82, py: -3, px: 6, heavy: true },
  disgusted: { brow: [14, -8], mouth: "grimace", eye: 0.75, py: 2, px: 0, greenish: true, heavy: true },
  shocked: { brow: [-18, -16], mouth: "o", eye: 1.3, py: 0, px: 0, sweat: 1 },
  blush_panic: { brow: [-15, 10], mouth: "wavy", eye: 1.18, py: 0, px: -4, sweat: 2, blush: true },
  angry_yell: { brow: [16, -12], mouth: "scream", eye: 1.12, py: 0, px: 0 },
  confused: { brow: [-12, 8], mouth: "o", eye: 1.05, py: 0, px: 0 },
  panic: { brow: [-18, -10], mouth: "scream", eye: 1.28, py: 0, px: 0, sweat: 2 },
  resigned: { brow: [-14, 12], mouth: "frown", eye: 0.75, py: 5, px: 0, sweat: 1, heavy: true, blush: true },
};

const faceCache = new Map<string, THREE.Texture>();
export const faceTex = (skin: string, e: Expr, talk: boolean, blink: boolean, glasses = false) => {
  const k = `${skin}|${e}|${talk}|${blink}|${glasses}`;
  if (faceCache.has(k)) return faceCache.get(k)!;
  const S = 256;
  const p = EX[e];
  const t = canvasTex(S, S, (g) => {
    g.fillStyle = skin;
    g.fillRect(0, 0, S, S);
    if (p.pale) {
      g.fillStyle = "rgba(210, 232, 255, 0.34)";
      g.fillRect(0, 0, S, 130);
    }
    if (p.greenish) {
      g.fillStyle = "rgba(125, 210, 95, 0.28)";
      g.fillRect(0, 0, S, S);
    }
    if (p.blush) {
      g.fillStyle = "rgba(255, 82, 98, 0.48)";
      g.beginPath();
      g.ellipse(58, 152, 28, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(198, 152, 28, 16, 0, 0, Math.PI * 2);
      g.fill();
    }

    g.fillStyle = INK;
    g.strokeStyle = INK;
    g.lineCap = "round";
    g.lineJoin = "round";

    const eyes = [
      [84, 110],
      [172, 110],
    ];
    eyes.forEach(([x, y]) => {
      if (blink) {
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x - 17, y + 4);
        g.quadraticCurveTo(x, y + 12, x + 17, y + 4);
        g.stroke();
        return;
      }
      if (p.eye > 1.2) {
        // White sclera for wide-eyed shock/panic
        g.fillStyle = "#ffffff";
        g.lineWidth = 6;
        g.beginPath();
        g.ellipse(x, y, 21, 26, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(x + p.px * 0.5, y + p.py * 0.5, 9, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(x + p.px, y + p.py, 14 * p.eye, 21 * p.eye, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(x + p.px - 4, y + p.py - 8, 4.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = INK;
      }
      if (p.heavy) {
        g.fillStyle = skin;
        g.fillRect(x - 24, y + p.py - 30, 48, 19);
        g.fillStyle = INK;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x - 18, y + p.py - 11);
        g.lineTo(x + 18, y + p.py - 11);
        g.stroke();
      }
    });

    if (glasses) {
      g.strokeStyle = "#2b1d16";
      g.lineWidth = 6;
      g.strokeRect(54, 86, 60, 46);
      g.strokeRect(142, 86, 60, 46);
      g.beginPath();
      g.moveTo(114, 108);
      g.lineTo(142, 108);
      g.stroke();
      g.strokeStyle = INK;
    }

    // Eyebrows
    eyes.forEach(([x], i) => {
      const s = i === 0 ? 1 : -1;
      const inner = 70 + p.brow[0];
      const outer = 70 + p.brow[1];
      const xi = x + 19 * s;
      const xo = x - 23 * s;
      g.fillStyle = INK;
      g.beginPath();
      g.moveTo(xo, outer);
      g.lineTo(xi, inner);
      g.lineTo(xi, inner + 11);
      g.lineTo(xo, outer + 11);
      g.closePath();
      g.fill();
    });

    // Sniff nostrils cue
    if (e === "sniff") {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(121, 144, 4, 0, Math.PI * 2);
      g.arc(135, 144, 4, 0, Math.PI * 2);
      g.fill();
    }

    // Mouth
    const my = 180;
    const m: Mouth = talk ? "talk" : p.mouth;
    g.lineWidth = 9;
    g.strokeStyle = INK;
    g.fillStyle = INK;
    if (m === "line") {
      g.beginPath();
      g.moveTo(104, my);
      g.lineTo(152, my);
      g.stroke();
    } else if (m === "smirk") {
      g.beginPath();
      g.moveTo(100, my + 3);
      g.quadraticCurveTo(138, my + 10, 162, my - 10);
      g.stroke();
    } else if (m === "frown") {
      g.beginPath();
      g.moveTo(98, my + 12);
      g.quadraticCurveTo(128, my - 12, 158, my + 12);
      g.stroke();
    } else if (m === "wavy") {
      g.beginPath();
      g.moveTo(92, my);
      g.bezierCurveTo(106, my - 13, 116, my + 13, 128, my);
      g.bezierCurveTo(140, my - 13, 150, my + 13, 164, my);
      g.stroke();
    } else if (m === "grimace") {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.roundRect(92, my - 14, 72, 28, 8);
      g.fill();
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(94, my);
      g.lineTo(162, my);
      for (let tx = 110; tx <= 146; tx += 18) {
        g.moveTo(tx, my - 13);
        g.lineTo(tx, my + 13);
      }
      g.stroke();
    } else if (m === "o") {
      g.beginPath();
      g.ellipse(128, my + 2, 17, 23, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#b93d4e";
      g.beginPath();
      g.ellipse(128, my + 10, 10, 8, 0, 0, Math.PI * 2);
      g.fill();
    } else if (m === "scream" || m === "talk") {
      const rx = m === "scream" ? 30 : 21;
      const ry = m === "scream" ? 25 : 17;
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(128, my + 2, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.fillRect(128 - rx + 7, my - ry + 4, (rx - 7) * 2, 8);
      g.fillStyle = "#d1495b";
      g.beginPath();
      g.ellipse(128, my + ry * 0.45, rx * 0.55, ry * 0.35, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Sweat drops
    if (p.sweat) {
      const drops = p.sweat >= 2 ? [[212, 54], [42, 74]] : [[212, 58]];
      drops.forEach(([dx, dy]) => {
        g.fillStyle = "#6ec6ff";
        g.strokeStyle = INK;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(dx, dy);
        g.quadraticCurveTo(dx + 16, dy + 30, dx, dy + 37);
        g.quadraticCurveTo(dx - 16, dy + 30, dx, dy);
        g.fill();
        g.stroke();
      });
    }
  });
  faceCache.set(k, t);
  return t;
};

export type Look = {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  tie?: string;
  vest?: string;
  badge?: string;
  hairStyle?: "short" | "messy" | "spiky" | "hijab" | "bun";
  glasses?: boolean;
  skirt?: boolean;
};

export class Char {
  root = new THREE.Group();
  hips = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  prop = new THREE.Group();
  faceMat: THREE.MeshToonMaterial;
  look: Look;

  constructor(look: Look) {
    this.look = look;
    const L = look;
    this.root.add(this.hips);

    // Blocky legs, pivot at hip y=2
    for (const [g, x] of [
      [this.legL, -0.5],
      [this.legR, 0.5],
    ] as const) {
      g.position.set(x, 2, 0);
      this.hips.add(g);
      box(g, 0.96, 1.85, 0.98, L.pants, 0, -0.92, 0, 0.038);
      // Shoes
      box(g, 0.98, 0.34, 1.12, "#23262e", 0, -1.85, 0.07, 0.03);
    }

    if (L.skirt) {
      box(this.hips, 2.08, 0.9, 1.12, L.pants, 0, 1.85, 0, 0.035);
    }

    // Torso
    box(this.hips, 2.0, 2.0, 1.0, L.shirt, 0, 3.0, 0, 0.04);
    if (L.vest) {
      box(this.hips, 2.06, 1.85, 1.05, L.vest, 0, 2.95, 0, 0.035);
      box(this.hips, 0.75, 1.88, 1.08, L.shirt, 0, 2.97, 0, false);
    }
    if (L.tie) {
      box(this.hips, 0.32, 1.32, 0.08, L.tie, 0, 3.12, 0.53, 0.025);
    }
    if (L.badge) {
      box(this.hips, 0.42, 0.28, 0.08, L.badge, 0.58, 3.45, 0.54, 0.02);
    }

    // Arms, pivot at shoulder y=3.9
    for (const [g, x] of [
      [this.armL, -1.5],
      [this.armR, 1.5],
    ] as const) {
      g.position.set(x, 3.9, 0);
      this.hips.add(g);
      box(g, 0.96, 1.5, 0.98, L.vest ?? L.shirt, 0, -0.65, 0, 0.038);
      box(g, 0.94, 0.62, 0.96, L.skin, 0, -1.62, 0, 0.032);
    }
    this.armR.add(this.prop);
    this.prop.position.set(0, -1.85, 0.35);

    // Blocky head: face on +Z
    this.head.position.set(0, 4.0, 0);
    this.hips.add(this.head);
    const sk = toon(L.skin);
    this.faceMat = new THREE.MeshToonMaterial({
      color: "#ffffff",
      gradientMap: (toon(L.skin) as THREE.MeshToonMaterial).gradientMap,
    });
    const hm = new THREE.Mesh(geo(1.32, 1.32, 1.32), [sk, sk, sk, sk, this.faceMat, sk]);
    hm.position.y = 0.66;
    hm.castShadow = true;
    ink(hm, 1.32, 1.32, 1.32, 0.042);
    this.head.add(hm);

    const hs = L.hairStyle ?? "short";
    if (hs === "hijab") {
      box(this.head, 1.46, 0.3, 1.46, L.hair, 0, 1.34, 0, 0.035);
      box(this.head, 1.48, 1.42, 0.85, L.hair, 0, 0.68, -0.34, 0.035);
      box(this.head, 0.2, 1.25, 0.8, L.hair, -0.72, 0.62, 0.2, 0.03);
      box(this.head, 0.2, 1.25, 0.8, L.hair, 0.72, 0.62, 0.2, 0.03);
      box(this.hips, 1.7, 0.55, 1.16, L.hair, 0, 3.92, 0.04, 0.03);
    } else {
      box(this.head, 1.4, 0.26, 1.4, L.hair, 0, 1.36, 0, 0.035);
      box(this.head, 1.4, 0.95, 0.24, L.hair, 0, 0.88, -0.62, 0.035);
      box(this.head, 0.2, 0.55, 1.1, L.hair, -0.66, 1.05, -0.05, 0.03);
      box(this.head, 0.2, 0.55, 1.1, L.hair, 0.66, 1.05, -0.05, 0.03);
      if (hs === "messy") {
        const sp = [
          [-0.42, 0.32, 0.44, 0.34],
          [0.08, 0.46, 0.36, -0.18],
          [0.44, 0.28, 0.34, 0.4],
          [-0.15, 0.36, 0.34, -0.45],
        ];
        sp.forEach(([x, h, w, z], i) => {
          const b = box(this.head, w, h, w, L.hair, x, 1.45 + h / 2, z, 0.03);
          b.rotation.z = (i % 2 ? 1 : -1) * 0.28;
        });
        box(this.head, 0.42, 0.26, 0.14, L.hair, -0.25, 1.18, 0.69, 0.025);
      } else if (hs === "spiky") {
        for (let i = -1; i <= 1; i++) {
          const b = box(this.head, 0.36, 0.44, 0.48, L.hair, i * 0.4, 1.56, 0.15, 0.03);
          b.rotation.x = -0.25;
        }
      } else if (hs === "bun") {
        box(this.head, 0.62, 0.62, 0.62, L.hair, 0, 1.05, -0.92, 0.035);
      }
    }
    this.setFace("neutral");
  }

  setFace(e: Expr, talk = false, blink = false) {
    const t = faceTex(this.look.skin, e, talk, blink, !!this.look.glasses);
    if (this.faceMat.map !== t) {
      this.faceMat.map = t;
      this.faceMat.needsUpdate = true;
    }
  }
}
