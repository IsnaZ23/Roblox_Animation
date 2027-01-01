// Shot plan + per-frame 3D choreography for "Tragedi Bangku Belakang".
// Driven dynamically by words.json & timeline.json (generated from script.json),
// following roblox-reels camera grammar (smootherstep glides, creeping holds, 7-frame flip-kicks on impacts,
// faces toward lens, comic pop-in stickers).
import * as THREE from "three";
import wordsData from "./words.json";
import timelineData from "./timeline.json";
import { smooth, makeSticker, poseSticker, Sticker } from "./kit";
import { World } from "./world";
import { Char, Expr } from "./chars";

type WordEntry = {
  w: string;
  line: number;
  idx: number;
  speaker: string;
  s: number;
  e: number;
};
type LineMeta = {
  id: number;
  scene: number;
  speaker: string;
  s: number;
  e: number;
  f0: number;
  f1: number;
};

export const FPS = timelineData.fps || 30;
export const WIDTH = timelineData.width || 1080;
export const HEIGHT = timelineData.height || 1920;
export const TOTAL = timelineData.totalFrames || 1500;

const words = wordsData as WordEntry[];
const lines = timelineData.lines as LineMeta[];

const byLine: Record<number, WordEntry[]> = {};
for (const w of words) {
  (byLine[w.line] ||= []).push(w);
}
const lineMap: Record<number, LineMeta> = {};
for (const lm of lines) {
  lineMap[lm.id] = lm;
}

/** Frame of word `idx` in `line` (clamped safely if line text is edited in script.json) */
export const W = (l: number, idx = 0): number => {
  const arr = byLine[l];
  if (!arr || arr.length === 0) return lineMap[l]?.f0 ?? 0;
  const clamped = Math.max(0, Math.min(arr.length - 1, idx));
  return Math.round(arr[clamped].s * FPS);
};
export const LS = (l: number): number => lineMap[l]?.f0 ?? W(l, 0);
export const LE = (l: number): number => lineMap[l]?.f1 ?? W(l, 99) + 15;

type V = [number, number, number];
type Key = { f: number; p: V; l: V; fov: number };
type Shot = { a: number; name: string; keys: Key[]; creep?: number };
const k = (f: number, p: V, l: V, fov: number): Key => ({ f, p, l, fov });

// Camera shots (~1-2.5 s per phrase, faces always toward camera, 6.5-8.5u distance for 9:16 vertical framing)
export const SHOTS: Shot[] = [
  // Scene 1: Opening — Bu Rina writing on chalkboard -> slow push-in to Riko trembling in back row
  {
    a: 0,
    name: "s1-intro-board",
    keys: [
      k(0, [-4.4, 5.3, -4.5], [-0.8, 4.6, -12.6], 54),
      k(Math.max(12, Math.round(LS(0) * 0.45)), [-3.6, 5.1, -5.4], [-0.9, 4.6, -12.6], 52),
    ],
  },
  {
    a: Math.max(14, Math.round(LS(0) * 0.45)),
    name: "s1-push-backrow",
    keys: [
      k(Math.max(14, Math.round(LS(0) * 0.45)), [-0.2, 6.0, -4.6], [2.8, 3.7, 6.2], 54),
      k(W(0, 4) - 2, [2.2, 4.8, -1.2], [2.8, 3.8, 6.2], 52),
    ],
  },
  {
    a: W(0, 4) - 2,
    name: "s1-snap-bagas-whisper",
    keys: [
      k(W(0, 4) - 2, [2.5, 4.5, -0.4], [2.8, 3.85, 6.2], 50),
      k(LE(0), [2.7, 4.45, 0.1], [2.95, 3.85, 6.2], 49),
    ],
    creep: 0.0006,
  },
  {
    a: LS(1) - 2,
    name: "s1-riko-tremble",
    keys: [
      k(LS(1) - 2, [3.6, 4.45, 0.2], [4.18, 3.88, 6.2], 50),
      k(LE(1) + 4, [3.75, 4.4, 0.7], [4.2, 3.88, 6.2], 48),
    ],
    creep: 0.0006,
  },

  // Scene 2: Conflict & Discovery — Bagas sniffs green stink -> tilt down to brown droplets -> coffee excuse -> accusation
  {
    a: LS(2) - 3,
    name: "s2-bagas-sniff",
    keys: [
      k(LS(2) - 3, [0.8, 4.6, -0.6], [1.65, 3.95, 6.2], 52),
      k(W(2, 6), [1.2, 4.6, -0.3], [2.2, 3.95, 6.2], 52),
    ],
    creep: 0.0006,
  },
  {
    a: LS(3) - 2,
    name: "s2-bagas-shock-to-chair",
    keys: [
      // Behind z=1.8 row (at z=2.45) so Siti never blocks Bagas & Riko!
      k(LS(3) - 2, [1.8, 4.5, 2.45], [2.5, 3.88, 6.2], 56),
      k(W(3, 3) - 2, [2.1, 4.4, 2.6], [2.7, 3.7, 6.2], 55),
    ],
    creep: 0.0004,
  },
  {
    // Unobstructed right-aisle sharp tilt-down snap-zoom onto brown drops dripping down Riko's chair leg!
    a: W(3, 3) - 2,
    name: "s2-tilt-down-drops",
    keys: [
      k(W(3, 3) - 2, [7.6, 2.5, 4.2], [4.84, 0.9, 5.85], 50),
      k(W(3, 6), [6.7, 1.45, 4.65], [4.84, 0.55, 5.84], 46),
      k(LE(3), [6.5, 1.38, 4.78], [4.84, 0.48, 5.84], 45),
    ],
    creep: 0.0004,
  },
  {
    a: LS(4) - 2,
    name: "s2-riko-kopi-susu",
    keys: [
      k(LS(4) - 2, [3.6, 4.5, -0.2], [4.18, 4.0, 6.2], 50),
      k(LE(4), [3.75, 4.45, 0.3], [4.2, 4.0, 6.2], 49),
    ],
    creep: 0.0005,
  },
  {
    a: LS(5) - 2,
    name: "s2-bagas-roast",
    keys: [
      // Safely behind z=1.8 desks (at z=2.3..2.45) showing both Bagas & Riko with zero ink-hull clipping!
      k(LS(5) - 2, [1.7, 4.6, 2.3], [2.75, 3.88, 6.2], 58),
      k(W(5, 14) - 2, [1.9, 4.55, 2.42], [2.75, 3.88, 6.2], 57),
    ],
    creep: 0.0003,
  },
  {
    a: W(5, 14) - 2,
    name: "s2-snap-berak-dicelana",
    keys: [
      // Clear of Siti's backrest/hijab at z=2.5 (start at z=2.78) so zero clipping on cut frame!
      k(W(5, 14) - 2, [2.25, 4.42, 2.78], [2.8, 3.9, 6.2], 58),
      k(LE(5) + 3, [2.4, 4.38, 2.95], [2.9, 3.9, 6.2], 56),
    ],
    creep: 0.0004,
  },

  // Scene 3: Class Escalation — Quick pan to Siti turning back -> Bu Rina turns from board -> cricket silence -> Bagas jumps & yells
  {
    a: LS(6) - 3,
    name: "s3-pan-siti",
    keys: [
      // Center-aisle camera at z=5.4 (in front of Bagas/Riko at z=6.2!) looking at turned-around Siti (x=2.75, z=1.8) + chalkboard behind her!
      k(LS(6) - 3, [0.3, 4.85, 5.4], [2.1, 3.8, 1.8], 56),
      k(LS(6) + 8, [0.6, 4.75, 5.3], [2.75, 3.8, 1.8], 55),
      k(LE(6), [0.8, 4.7, 5.1], [2.75, 3.8, 1.8], 53),
    ],
    creep: 0.0003,
  },
  {
    a: LS(7) - 2,
    name: "s3-burina-turns",
    keys: [
      // Bu Rina turns around at z=-11.8 facing +Z, camera at z=-4.4 (7.4u away) sees her waist-up + chalkboard!
      k(LS(7) - 2, [0.6, 4.9, -4.4], [-1.0, 4.35, -11.8], 52),
      k(LE(7), [0.4, 4.85, -4.9], [-1.0, 4.38, -11.8], 50),
    ],
    creep: 0.0005,
  },
  {
    a: LE(7) + 1,
    name: "s3-cricket-silence",
    keys: [
      // Awkward wide class freeze bathed in green stink clouds
      k(LE(7) + 1, [-0.5, 6.2, -5.0], [1.8, 3.5, 4.5], 56),
      k(LS(8) - 2, [-0.4, 6.1, -4.6], [1.8, 3.5, 4.5], 55),
    ],
    creep: 0.0003,
  },
  {
    a: LS(8) - 2,
    name: "s3-bagas-jumps-yells",
    keys: [
      // Elevated behind z=1.8 row (z=2.0, y=5.55) looking down slightly at jumping Bagas & seated Riko
      k(LS(8) - 2, [0.4, 5.55, 1.9], [1.9, 3.95, 5.7], 58),
      k(LE(8), [0.6, 5.45, 2.1], [1.85, 4.0, 5.7], 56),
    ],
    creep: 0.0003,
  },

  // Scene 4: Climax & Outro — Riko stands in panic + floor splat -> chaos stampede out front door -> Bu Rina orders back door -> duck-waddle outro
  {
    a: LS(9) - 2,
    name: "s4-riko-stands-panic",
    keys: [
      k(LS(9) - 2, [3.5, 5.0, 2.3], [4.2, 4.4, 6.3], 56),
      k(LE(9) - 10, [3.7, 4.9, 2.55], [4.2, 4.45, 6.3], 54),
    ],
    creep: 0.0003,
  },
  {
    a: LE(9) - 10,
    name: "s4-splat-insert",
    keys: [
      k(LE(9) - 10, [6.8, 2.3, 4.4], [4.25, 0.45, 6.3], 50),
      k(LS(10) - 2, [6.4, 2.0, 4.6], [4.25, 0.35, 6.3], 48),
    ],
    creep: 0.0004,
  },
  {
    a: LS(10) - 2,
    name: "s4-stampede-frontdoor",
    keys: [
      // High wide classroom angle capturing Siti & classmates sprinting across the room toward the open front door!
      k(LS(10) - 2, [-1.5, 6.6, 3.6], [5.0, 3.2, -6.5], 58),
      k(LE(10), [-0.8, 6.3, 2.0], [7.2, 3.3, -8.8], 58),
    ],
    creep: 0.0003,
  },
  {
    a: LS(11) - 2,
    name: "s4-burina-near-door",
    keys: [
      // 7.5u from Bu Rina as she backs toward front-right door covering her nose & pointing to back door
      k(LS(11) - 2, [1.5, 5.0, -3.2], [7.4, 4.1, -10.2], 53),
      k(LE(11), [2.1, 4.95, -3.6], [7.9, 4.1, -10.3], 51),
    ],
    creep: 0.0004,
  },
  {
    a: LS(12) - 3,
    name: "s4-riko-duck-waddle",
    keys: [
      // Safely inside the right aisle (x=9.4..9.9, z=2.0..2.8) keeping Riko 4.5u ahead so his blushing face, duck-waddle legs, & open back door stay 100% visible!
      k(LS(12) - 3, [9.2, 4.5, 1.8], [5.0, 3.3, 6.5], 56),
      k(W(12, 5), [9.6, 4.4, 2.3], [6.9, 3.3, 7.1], 56),
      k(TOTAL - 1, [9.9, 4.3, 2.8], [8.6, 3.3, 7.6], 55),
    ],
    creep: 0.0002,
  },
];

// Impact frames (7-frame camera flip-kick aligned to vine_boom beats)
export const KICKS = [W(0, 4), W(3, 0), W(3, 3), W(5, 14), W(8, 2), LE(9) - 8];
export const FLASH_FRAMES = [W(3, 3) - 1, W(8, 2) - 1, LE(9) - 9];

export const shotAt = (f: number) => {
  let i = 0;
  while (i + 1 < SHOTS.length && SHOTS[i + 1].a <= f) i++;
  return i;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const camAt = (f: number) => {
  const s = SHOTS[shotAt(f)];
  const K = s.keys;
  let p = K[0].p;
  let l = K[0].l;
  let fov = K[0].fov;
  for (let i = 0; i + 1 < K.length; i++) {
    if (f >= K[i].f) {
      const t = smooth((f - K[i].f) / Math.max(1, K[i + 1].f - K[i].f));
      p = lerp3(K[i].p, K[i + 1].p, t);
      l = lerp3(K[i].l, K[i + 1].l, t);
      fov = lerp(K[i].fov, K[i + 1].fov, t);
    }
  }
  const c = (s.creep ?? 0.0012) * Math.max(0, f - s.a);
  p = lerp3(p, l, Math.min(0.28, c));

  let kick = 0;
  for (const kf of KICKS) {
    const d = f - kf;
    if (d >= 0 && d < 7) {
      kick += (d % 2 ? -1 : 1) * (1 - d / 7) * 0.24;
    }
  }
  return {
    p,
    l: [l[0] + kick, l[1] + kick * 0.65, l[2]] as V,
    fov,
    roll: kick * 0.045,
  };
};

// ---------------- Character posing helpers ----------------
const resetChar = (c: Char) => {
  c.hips.position.set(0, 0, 0);
  c.hips.rotation.set(0, 0, 0);
  c.head.rotation.set(0, 0, 0);
  c.armL.rotation.set(0, 0, 0);
  c.armR.rotation.set(0, 0, 0);
  c.legL.rotation.set(0, 0, 0);
  c.legR.rotation.set(0, 0, 0);
};

const sitPose = (c: Char) => {
  c.hips.position.y = -0.72;
  c.legL.rotation.x = -1.48;
  c.legR.rotation.x = -1.48;
  c.armL.rotation.x = -0.82;
  c.armR.rotation.x = -0.82;
};

const coverNoseLeft = (c: Char) => {
  // In Three.js XYZ Euler order (Rz applied first), +0.68 swings armL inward from x=-1.5 over the nose (x=-0.4),
  // then Rx=-1.92 lifts the hand right in front of the mouth/nose!
  c.armL.rotation.set(-1.92, 0, 0.68);
};

const faceTo = (c: Char, x: number, z: number) => {
  c.root.rotation.y = Math.atan2(x - c.root.position.x, z - c.root.position.z);
};

const isTalking = (speaker: string, f: number): boolean => {
  const t = f / FPS;
  for (const w of words) {
    if (w.speaker === speaker && t >= w.s && t <= w.e) {
      return ((f >> 1) & 1) === 0;
    }
  }
  return false;
};

const blinkAt = (f: number, seed: number) => ((f + Math.floor(seed * 41)) % 71) < 3;

export class Director {
  stickers: Sticker[] = [];

  constructor(public w: World) {
    const R = w.root;
    const add = (s: Sticker) => {
      this.stickers.push(s);
      R.add(s.sprite);
    };

    // PRD visual SFX: floating vibrating "KRUK... KROOOK..." above Riko's stomach + comic stickers
    add(
      makeSticker(
        "KRUK... KROOOK...",
        "#ff9f2e",
        1.05,
        Math.max(6, Math.round(LS(0) * 0.35)),
        Math.max(34, LS(0) + 10),
        new THREE.Vector3(4.2, 4.95, 5.6),
        0.09
      )
    );
    add(
      makeSticker(
        "KRUK... KROOOK...",
        "#ff9f2e",
        0.95,
        LE(1) - 10,
        24,
        new THREE.Vector3(4.2, 4.95, 5.6),
        0.1
      )
    );
    add(makeSticker("?!", "#ffd21f", 0.85, W(0, 4), 22, new THREE.Vector3(1.5, 5.1, 6.0)));
    add(makeSticker("BAU!!", "#7cf05a", 0.95, W(2, 2), 34, new THREE.Vector3(2.1, 5.05, 5.9), 0.05));
    add(makeSticker("!!!", "#ff4d4d", 0.9, W(3, 3), 32, new THREE.Vector3(4.85, 1.35, 5.6), 0.06));
    add(makeSticker("KOPI SUSU?!", "#ffd21f", 0.88, W(4, 2), 36, new THREE.Vector3(4.1, 5.15, 5.8)));
    add(makeSticker("...", "#ffffff", 1.0, LE(7) + 2, Math.max(12, LS(8) - LE(7) - 3), new THREE.Vector3(1.5, 5.3, 3.0)));
    add(makeSticker("BIOHAZARD!", "#84f542", 0.98, W(8, 7), 34, new THREE.Vector3(0.6, 5.9, 5.3), 0.06));
    add(makeSticker("PLOK!", "#c97a3a", 0.9, LE(9) - 8, 22, new THREE.Vector3(4.25, 1.25, 6.0), 0.07));
    add(makeSticker("KABUR!!", "#ff595e", 1.05, LS(10) + 2, 36, new THREE.Vector3(4.8, 5.6, -4.5), 0.06));
    add(makeSticker("SEBLAK LV.10", "#ff6b35", 0.95, W(12, 5), 48, () => {
      const p = w.cast.riko.root.position;
      return new THREE.Vector3(p.x, 5.65, p.z);
    }));
  }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const w = this.w;
    const { riko, bagas, siti, burina } = w.cast;
    const cricketFreeze = f > LE(7) && f < LS(8);

    // Reset rigs
    resetChar(riko);
    resetChar(bagas);
    resetChar(siti);
    resetChar(burina);
    w.extras.forEach(resetChar);

    // Camera
    const ca = camAt(f);
    cam.position.set(...ca.p);
    cam.fov = ca.fov;
    cam.up.set(0, 1, 0);
    cam.lookAt(...ca.l);
    cam.rotateZ(ca.roll);
    cam.updateProjectionMatrix();

    // Subtle sunlight shimmer
    w.sunBeams.forEach((b, i) => {
      (b.material as THREE.MeshBasicMaterial).opacity = 0.095 + 0.02 * Math.sin(f * 0.05 + i);
    });

    // Doors swing OUTWARD (+1.45 rad) into the hallway (+X) so they never block interior cameras!
    const frontOpenT = smooth((f - (LS(10) - 4)) / 12);
    w.frontDoorPivot.rotation.y = 1.45 * frontOpenT;
    const backOpenT = smooth((f - W(11, 4)) / 14);
    w.backDoorPivot.rotation.y = 1.45 * backOpenT;

    // ---------------- 1) RIKO ----------------
    let rikoExpr: Expr = "tense_sweat";
    if (f < LS(9)) {
      // Seated in back-right desk facing -Z
      riko.root.position.set(...w.seats.riko);
      riko.root.rotation.y = Math.PI;
      sitPose(riko);
      // Holding stomach tightly & trembling
      riko.armL.rotation.set(-1.12, 0, -0.36);
      riko.armR.rotation.set(-1.12, 0, 0.36);
      if (!cricketFreeze) {
        riko.hips.position.x = Math.sin(f * 1.9) * 0.035;
      }
      if (f >= LS(1) && f <= LE(1) + 6) {
        riko.head.rotation.y = 0.25; // glancing slightly toward Bagas
      }
      if (f >= LS(3)) {
        rikoExpr = "shocked";
      }
      if (f >= LS(4) - 2 && f < LS(6)) {
        rikoExpr = "blush_panic";
        // Frantic denial hand-waving during Line 4
        if (f <= LE(4) + 4) {
          const wave = Math.sin(f * 0.75) * 0.35;
          riko.armL.rotation.set(-1.55 + wave, 0, 0.2);
          riko.armR.rotation.set(-1.55 - wave, 0, -0.2);
          riko.head.rotation.y = 0.32;
        }
      }
      if (f >= LS(6)) {
        rikoExpr = "blush_panic";
        riko.head.rotation.x = 0.14; // shrinking down in embarrassment
      }
    } else if (f < LS(12)) {
      // Scene 4: Stands up abruptly in panic!
      const standT = smooth((f - LS(9)) / 7);
      riko.root.position.set(w.seats.riko[0], 0, w.seats.riko[2] + 0.15 * standT);
      riko.root.rotation.y = Math.PI - 0.12;
      riko.hips.position.y = lerp(-0.72, 0, standT);
      riko.legL.rotation.x = lerp(-1.48, 0, standT);
      riko.legR.rotation.x = lerp(-1.48, 0, standT);
      // Clenching legs awkwardly after the splat at LE(9)-8
      if (f >= LE(9) - 8) {
        rikoExpr = "blush_panic";
        riko.legL.rotation.z = -0.18;
        riko.legR.rotation.z = 0.18;
        riko.armL.rotation.set(-0.9, 0, -0.25);
        riko.armR.rotation.set(-0.9, 0, 0.25);
      } else {
        rikoExpr = "panic";
        const flail = Math.sin(f * 0.7) * 0.35;
        riko.armL.rotation.set(-1.65 + flail, 0, 0.25);
        riko.armR.rotation.set(-1.65 - flail, 0, -0.25);
      }
      if (f >= LS(11)) {
        rikoExpr = "resigned";
        faceTo(riko, burina.root.position.x, burina.root.position.z);
      }
    } else {
      // Line 12 -> end: Comedy duck-waddle walk toward the open back door (x: 4.2 -> 8.8, z: 6.35 -> 7.65)
      rikoExpr = "resigned";
      const walkT = Math.min(1, Math.max(0, (f - LS(12)) / Math.max(30, TOTAL - LS(12))));
      const wx = lerp(w.seats.riko[0], 8.8, walkT);
      const wz = lerp(w.seats.riko[2] + 0.15, 7.65, smooth(Math.min(1, walkT * 1.3)));
      riko.root.position.set(wx, 0, wz);
      faceTo(riko, 10.2, 4.2); // faces three-quarter toward camera while waddling toward the back door!
      // Wide-splayed duck waddle!
      const step = f * 0.42;
      riko.legL.rotation.z = -0.34;
      riko.legR.rotation.z = 0.34;
      riko.legL.rotation.x = Math.sin(step) * 0.45;
      riko.legR.rotation.x = -Math.sin(step) * 0.45;
      riko.hips.rotation.z = Math.sin(step) * 0.17;
      riko.hips.position.y = -0.12 + Math.abs(Math.cos(step)) * 0.1;
      riko.armL.rotation.set(-0.35, 0, 0.48);
      riko.armR.rotation.set(-0.35, 0, -0.48);
      riko.head.rotation.x = 0.12;
      riko.head.rotation.y = -0.35;
    }
    riko.setFace(rikoExpr, isTalking("riko", f), !cricketFreeze && blinkAt(f, 0.2));

    // ---------------- 2) BAGAS ----------------
    let bagasExpr: Expr = "suspicious";
    if (f < LS(8) - 3) {
      bagas.root.position.set(...w.seats.bagas);
      bagas.root.rotation.y = Math.PI;
      sitPose(bagas);
      if (f < LS(2)) {
        // Whispering & side-eyeing Riko
        bagasExpr = "suspicious";
        bagas.head.rotation.y = -0.52;
        bagas.hips.rotation.y = -0.14;
      } else if (f < LS(3)) {
        // Sniffing air -> disgusted
        const disgustedYet = f >= W(2, 4);
        bagasExpr = disgustedYet ? "disgusted" : "sniff";
        bagas.head.rotation.y = disgustedYet ? -0.35 : Math.sin(f * 0.45) * 0.25;
        bagas.head.rotation.x = disgustedYet ? 0.08 : -0.18 + Math.sin(f * 0.6) * 0.08;
        if (disgustedYet) coverNoseLeft(bagas);
      } else if (f < LS(5)) {
        // Shocked looking & pointing down at Riko's chair leg!
        bagasExpr = "shocked";
        bagas.hips.rotation.y = -0.32;
        bagas.head.rotation.y = -0.45;
        bagas.head.rotation.x = 0.28;
        bagas.armR.rotation.set(-1.15, 0, -0.55); // pointing toward Riko's chair
      } else {
        // Scene 2 Line 5 -> Scene 3 Line 7: Covering nose & roasting Riko
        bagasExpr = f < LE(5) ? "angry_yell" : "disgusted";
        coverNoseLeft(bagas);
        bagas.hips.rotation.y = -0.25;
        bagas.head.rotation.y = -0.38;
        if (f < LE(5)) {
          bagas.armR.rotation.set(-1.55 + Math.sin(f * 0.6) * 0.2, 0, -0.4);
        }
      }
    } else if (f < LS(10) + 10) {
      // Line 8: Bagas stands & leaps sideways away from Riko into the open center aisle (x=0.25, z=5.2)!
      const jumpT = Math.min(1, Math.max(0, (f - (LS(8) - 3)) / 12));
      const bx = lerp(w.seats.bagas[0], 0.25, smooth(jumpT));
      const bz = lerp(w.seats.bagas[2], 5.2, smooth(jumpT));
      const hopY = Math.sin(jumpT * Math.PI) * 1.15;
      bagas.root.position.set(bx, hopY, bz);
      bagas.root.rotation.y = Math.PI - 0.12;
      bagasExpr = "panic";
      coverNoseLeft(bagas);
      bagas.armR.rotation.set(-1.35 + Math.sin(f * 0.7) * 0.22, 0, -0.65); // pointing sideways at Riko without blocking lens
    } else {
      // Joins the panic evacuation toward the front door!
      const runT = Math.min(1, (f - (LS(10) + 10)) / 68);
      const rx = lerp(0.25, 13.5, smooth(runT));
      const rz = lerp(5.2, -10.2, smooth(Math.min(1, runT * 1.15)));
      bagas.root.position.set(rx, 0, rz);
      faceTo(bagas, 13.8, -10.2);
      bagasExpr = "panic";
      const cyc = f * 0.75;
      bagas.legL.rotation.x = Math.sin(cyc) * 0.85;
      bagas.legR.rotation.x = -Math.sin(cyc) * 0.85;
      bagas.armL.rotation.x = -2.4 + Math.cos(cyc) * 0.5;
      bagas.armR.rotation.x = -2.4 - Math.cos(cyc) * 0.5;
    }
    bagas.setFace(bagasExpr, isTalking("bagas", f), !cricketFreeze && blinkAt(f, 0.5));

    // ---------------- 3) SITI (Ketua Kelas) ----------------
    let sitiExpr: Expr = "neutral";
    if (f < LS(6) - 6) {
      siti.root.position.set(...w.seats.siti);
      siti.root.rotation.y = Math.PI;
      sitPose(siti);
      if (f >= LS(3)) {
        // Subtle head twitch sensing something bad behind her
        sitiExpr = "sniff";
        siti.head.rotation.y = 0.18 * Math.sin(f * 0.2);
      }
    } else if (f < LS(10) - 2) {
      // Scene 3: Turns around in her seat to face Riko (+Z), covers nose & points accusingly!
      const turnT = smooth((f - (LS(6) - 6)) / 8);
      siti.root.position.set(...w.seats.siti);
      siti.root.rotation.y = lerp(Math.PI, 0.22, turnT);
      sitPose(siti);
      sitiExpr = f <= LE(6) ? "angry_yell" : "disgusted";
      coverNoseLeft(siti);
      if (f <= LE(6)) {
        siti.armR.rotation.set(-1.55 + Math.sin(f * 0.65) * 0.18, 0, -0.15); // pointing at Riko
      }
      if (f >= LS(7)) {
        // Looks toward Bu Rina when Bu Rina speaks, still covering nose
        siti.head.rotation.y = -0.5;
      }
    } else {
      // Scene 4 Line 10: Bolts up and sprints out the front door across the whole shot!
      const runT = Math.min(1, Math.max(0, (f - (LS(10) - 2)) / 105));
      const sx = lerp(w.seats.siti[0], 13.0, smooth(runT));
      const sz = lerp(w.seats.siti[2], -10.2, smooth(Math.min(1, runT * 1.08)));
      siti.root.position.set(sx, 0, sz);
      faceTo(siti, 14.2, -10.2);
      sitiExpr = "panic";
      const cyc = f * 0.82;
      siti.legL.rotation.x = Math.sin(cyc) * 0.9;
      siti.legR.rotation.x = -Math.sin(cyc) * 0.9;
      // Ragdoll panic flailing arms!
      siti.armL.rotation.set(-2.5 + Math.sin(cyc * 1.3) * 0.55, 0, 0.35);
      siti.armR.rotation.set(-2.5 - Math.sin(cyc * 1.3) * 0.55, 0, -0.35);
      siti.hips.rotation.z = Math.sin(cyc) * 0.12;
    }
    siti.setFace(sitiExpr, isTalking("siti", f), !cricketFreeze && blinkAt(f, 0.8));

    // ---------------- 4) BU RINA (Guru) ----------------
    let rinaExpr: Expr = "neutral";
    if (f < LS(7) - 6) {
      // Writing calmly on the chalkboard at front
      burina.root.position.set(-1.1, 0, -12.0);
      burina.root.rotation.y = Math.PI;
      burina.armR.rotation.x = -2.05 + Math.sin(f * 0.32) * 0.18;
      burina.armR.rotation.z = Math.cos(f * 0.24) * 0.14;
    } else if (f < LS(11) - 4) {
      // Turns around from chalkboard to face the class (+Z)
      const turnT = smooth((f - (LS(7) - 6)) / 9);
      burina.root.position.set(-1.1, 0, -11.8);
      burina.root.rotation.y = lerp(Math.PI, 0.12, turnT);
      if (f < LS(8)) {
        rinaExpr = "confused";
        burina.armR.rotation.set(-0.7, 0, -0.2);
      } else {
        rinaExpr = "shocked";
        coverNoseLeft(burina);
      }
    } else {
      // Scene 4 Line 11: Backs away toward the front door while covering nose & pointing to back door!
      const backT = smooth(Math.min(1, (f - (LS(11) - 4)) / 30));
      const bx = lerp(-1.1, 8.2, backT);
      const bz = lerp(-11.8, -10.3, backT);
      burina.root.position.set(bx, 0, bz);
      faceTo(burina, riko.root.position.x, riko.root.position.z);
      rinaExpr = f < LE(11) ? "shocked" : "disgusted";
      coverNoseLeft(burina);
      // Pointing urgently toward the back door (+X, +Z)
      burina.armR.rotation.set(-1.62 + Math.sin(f * 0.35) * 0.1, 0, -0.25);
      if (backT < 1) {
        const step = f * 0.55;
        burina.legL.rotation.x = Math.sin(step) * 0.4;
        burina.legR.rotation.x = -Math.sin(step) * 0.4;
      }
    }
    burina.setFace(rinaExpr, isTalking("burina", f), !cricketFreeze && blinkAt(f, 0.35));

    // ---------------- 5) EXTRA CLASSMATES ----------------
    w.extras.forEach((ex, i) => {
      const seat = w.seats.extras[i];
      const fleeStart = LS(10) + i * 4;
      if (f < fleeStart) {
        ex.root.position.set(...seat);
        ex.root.rotation.y = Math.PI;
        sitPose(ex);
        if (f >= LS(6) + i * 3) {
          ex.setFace(f >= LS(8) ? "shocked" : "disgusted", false, blinkAt(f, i * 0.4));
          coverNoseLeft(ex);
          ex.head.rotation.y = seat[0] < 0 ? -0.45 : 0.25;
        } else {
          ex.setFace("neutral", false, blinkAt(f, i * 0.4));
        }
      } else {
        // Ragdoll-panic stampede out the front door!
        const rt = Math.min(1, (f - fleeStart) / (95 + i * 7));
        const exX = lerp(seat[0], 14.0 + i * 0.6, smooth(rt));
        const exZ = lerp(seat[2], -10.2 + ((i % 3) - 1) * 0.35, smooth(Math.min(1, rt * 1.18)));
        ex.root.position.set(exX, 0, exZ);
        faceTo(ex, 14.5, -10.2);
        ex.setFace("panic", false, false);
        const cyc = f * 0.8 + i * 1.3;
        ex.legL.rotation.x = Math.sin(cyc) * 0.9;
        ex.legR.rotation.x = -Math.sin(cyc) * 0.9;
        ex.armL.rotation.set(-2.6 + Math.sin(cyc * 1.2) * 0.6, 0, 0.4);
        ex.armR.rotation.set(-2.6 - Math.sin(cyc * 1.2) * 0.6, 0, -0.4);
        ex.hips.rotation.z = Math.sin(cyc) * 0.16;
      }
    });

    // ---------------- 6) GREEN STINK CLOUD PARTICLES ----------------
    const stinkStart = LS(2) - 10;
    w.stinkPuffs.forEach((sp, i) => {
      if (f < stinkStart) {
        sp.mesh.visible = false;
        return;
      }
      const age = (f - stinkStart) / FPS; // seconds since stink began
      // Expand from back-right desk (4.2, 6.2) across middle of classroom as scenes escalate
      const roomSpread = Math.min(1, Math.max(0, (f - LS(5)) / Math.max(1, LS(9) - LS(5))));
      const maxR = lerp(2.2, 9.5, roomSpread);
      const centerZ = lerp(6.2, 1.2, roomSpread);
      const centerX = lerp(3.8, 1.4, roomSpread);
      const showCount = Math.min(w.stinkPuffs.length, 6 + Math.floor(age * 1.6));
      if (i >= showCount) {
        sp.mesh.visible = false;
        return;
      }
      sp.mesh.visible = true;
      const a = sp.ang + age * (0.25 + (i % 3) * 0.08);
      const rad = sp.rad * maxR;
      // Trail follows Riko slightly when he waddles out in Line 12
      const followRiko = f >= LS(12) && i < 8;
      const bx = followRiko ? riko.root.position.x - 0.6 : centerX;
      const bz = followRiko ? riko.root.position.z : centerZ;
      const rUse = followRiko ? 0.5 + sp.rad * 1.1 : rad;
      sp.mesh.position.set(
        bx + Math.cos(a) * rUse,
        1.1 + sp.rise * (0.5 + 0.5 * Math.sin(age * 1.2 + sp.seed)),
        bz + Math.sin(a) * rUse * 0.85
      );
      const sc = (0.75 + 0.45 * Math.sin(age * 1.8 + sp.seed)) * lerp(0.7, 1.45, roomSpread);
      sp.mesh.scale.set(sc * 1.25, sc * 0.85, sc * 1.25);
    });

    // ---------------- 7) BROWN LIQUID DROPS & PUDDLES ----------------
    // Dripping down Riko's front-right chair leg [4.84, y, 5.82] starting just before Line 3
    const dripStart = LS(3) - 12;
    if (f < dripStart) {
      w.brownDrops.forEach((d) => (d.visible = false));
      w.brownPuddle.visible = false;
    } else {
      w.brownPuddle.visible = true;
      w.brownPuddle.position.set(4.84, 0.025, 5.82);
      const pudScale = Math.min(1.15, 0.25 + ((f - dripStart) / 70) * 0.9);
      w.brownPuddle.scale.set(pudScale, 1, pudScale);

      w.brownDrops.forEach((d, i) => {
        if (i === 3) {
          // 4th drop is reserved for the stand-up splat at end of Line 9!
          const splatDropStart = LE(9) - 14;
          if (f >= splatDropStart && f < LE(9) - 6) {
            d.visible = true;
            const dt = (f - splatDropStart) / 8;
            d.position.set(4.22, lerp(1.55, 0.08, dt * dt), 6.28);
          } else {
            d.visible = false;
          }
          return;
        }
        // Continuous slow dripping down chair leg [4.84, 1.18 -> 0.06, 5.82] during Scene 2-3
        if (f > LS(9)) {
          d.visible = false;
          return;
        }
        d.visible = true;
        const cycle = ((f - dripStart + i * 13) % 36) / 36;
        d.position.set(4.84, lerp(1.18, 0.05, cycle * cycle), 5.82);
      });
    }

    // Floor splat when Riko stands up in Scene 4 (LE(9) - 7)
    const splatAt = LE(9) - 7;
    if (f < splatAt) {
      w.floorSplat.visible = false;
    } else {
      w.floorSplat.visible = true;
      const st = Math.min(1, (f - splatAt) / 5);
      const pop = st < 0.6 ? lerp(0.2, 1.22, st / 0.6) : lerp(1.22, 1.0, (st - 0.6) / 0.4);
      w.floorSplat.scale.set(pop, 1, pop);
    }

    // ---------------- 8) COMIC STICKERS ----------------
    for (const s of this.stickers) {
      poseSticker(s, f);
    }
  }
}
