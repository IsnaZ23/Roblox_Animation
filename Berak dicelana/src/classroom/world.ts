// 3D Indonesian Classroom ("Tragedi Bangku Belakang"):
// Cel-shaded / low-poly room with thick ink outlines, green chalkboard, wooden desks & chairs,
// windows with slanted volumetric sunbeams, front & back doors, Riko/Bagas/Siti/Bu Rina + classmates,
// billowing green stink cloud particles, and brown droplets/puddle under Riko's chair.
import * as THREE from "three";
import { box, toon, canvasTex, geo, ink, rng, INK } from "./kit";
import { Char, Look } from "./chars";

export const ROOM_BG = "#cfe6ff";

const chalkboardTex = () =>
  canvasTex(1024, 512, (g) => {
    g.fillStyle = "#1f4d36";
    g.fillRect(0, 0, 1024, 512);
    // Subtle chalk dust smudge
    g.fillStyle = "rgba(255,255,255,0.06)";
    g.beginPath();
    g.ellipse(480, 250, 340, 150, -0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#f4f7f0";
    g.font = '700 44px "Comic Sans MS", "Segoe UI", Arial, sans-serif';
    g.fillText("BIOLOGI - BAB 4: SISTEM PENCERNAAN", 54, 86);
    g.strokeStyle = "rgba(244,247,240,0.65)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(54, 106);
    g.lineTo(960, 106);
    g.stroke();
    g.font = '600 36px "Comic Sans MS", "Segoe UI", Arial, sans-serif';
    g.fillText("1. Lambung -> Asam Klorida (HCl)", 70, 180);
    g.fillText("2. Usus Besar -> Penyerapan Air", 70, 245);
    g.fillStyle = "#ffd97d";
    g.fillText("3. Efek Seblak Lv.10 = DARURAT!!", 70, 315);
    g.fillStyle = "#f4f7f0";
    g.font = '600 30px "Comic Sans MS", "Segoe UI", Arial, sans-serif';
    g.fillText("PR: Hal. 82 kumpul hari ini!", 70, 410);
  });

const floorTileTex = () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = "#e7dfd1";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#dfd5c5";
    g.fillRect(0, 0, 128, 128);
    g.fillRect(128, 128, 128, 128);
    g.strokeStyle = "rgba(120,108,92,0.45)";
    g.lineWidth = 4;
    g.strokeRect(0, 0, 128, 128);
    g.strokeRect(128, 0, 128, 128);
    g.strokeRect(0, 128, 128, 128);
    g.strokeRect(128, 128, 128, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(11, 13);
  return t;
};

const noticeTex = (title: string, bg: string, fg: string) =>
  canvasTex(512, 320, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 320);
    g.strokeStyle = INK;
    g.lineWidth = 14;
    g.strokeRect(7, 7, 498, 306);
    g.fillStyle = fg;
    g.font = '900 54px "Segoe UI Black", Arial, sans-serif';
    g.textAlign = "center";
    g.fillText(title, 256, 86);
    g.lineWidth = 8;
    for (let y = 140; y <= 260; y += 38) {
      g.beginPath();
      g.moveTo(64, y);
      g.lineTo(448, y);
      g.stroke();
    }
  });

const clockTex = () =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.beginPath();
    g.arc(128, 128, 110, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(128 + Math.sin(a) * 84, 128 - Math.cos(a) * 84);
      g.lineTo(128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98);
      g.stroke();
    }
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128, 62);
    g.stroke();
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(182, 146);
    g.stroke();
  });

/** Build a wooden school desk + chair facing -Z (toward the chalkboard) */
const buildDeskAndChair = (root: THREE.Object3D, x: number, z: number, addBookColor?: string) => {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  root.add(g);

  // Desk stands in front of student (-Z offset = -1.05)
  const dz = -1.05;
  box(g, 2.35, 0.18, 1.32, "#c68b52", 0, 2.15, dz, 0.035); // tabletop
  box(g, 2.15, 0.52, 1.12, "#9e6939", 0, 1.82, dz, 0.03); // drawer box
  for (const lx of [-1.02, 1.02]) {
    for (const lz of [-0.52, 0.52]) {
      box(g, 0.16, 2.1, 0.16, "#4d3627", lx, 1.05, dz + lz, 0.025);
    }
  }
  if (addBookColor) {
    const bk = box(g, 0.78, 0.12, 0.96, addBookColor, -0.32, 2.3, dz + 0.05, 0.025);
    bk.rotation.y = 0.14;
    box(g, 0.12, 0.08, 0.65, "#ffd21f", 0.45, 2.28, dz + 0.08, 0.02); // pencil
  }

  // Chair at z = +0.18 so student's hips sit centered on seat (height y = 1.2)
  const cz = 0.18;
  box(g, 1.55, 0.16, 1.42, "#b57b45", 0, 1.2, cz, 0.032); // seat
  box(g, 1.55, 1.18, 0.16, "#b57b45", 0, 2.12, cz + 0.64, 0.032); // backrest
  for (const lx of [-0.64, 0.64]) {
    for (const lz of [-0.56, 0.56]) {
      const h = lz > 0 ? 2.1 : 1.2;
      box(g, 0.16, h, 0.16, "#4d3627", lx, h / 2, cz + lz, 0.025);
    }
  }
  return g;
};

export type StinkPuff = {
  mesh: THREE.Mesh;
  seed: number;
  ang: number;
  rad: number;
  rise: number;
};

export class World {
  root = new THREE.Group();
  sun: THREE.DirectionalLight;
  cast: {
    riko: Char;
    bagas: Char;
    siti: Char;
    burina: Char;
  };
  extras: Char[] = [];
  frontDoorPivot = new THREE.Group();
  backDoorPivot = new THREE.Group();
  rikoChairGroup!: THREE.Group;
  stinkPuffs: StinkPuff[] = [];
  brownDrops: THREE.Mesh[] = [];
  brownPuddle: THREE.Mesh;
  floorSplat: THREE.Mesh;
  sunBeams: THREE.Mesh[] = [];

  // Canonical desk seat coordinates
  seats = {
    riko: [4.2, 0, 6.2] as [number, number, number],
    bagas: [1.3, 0, 6.2] as [number, number, number],
    siti: [2.75, 0, 1.8] as [number, number, number],
    extras: [
      [-2.0, 0, 6.2],
      [-4.9, 0, 6.2],
      [-2.0, 0, 1.8],
      [-4.9, 0, 1.8],
      [2.75, 0, -2.6],
      [-3.4, 0, -2.6],
    ] as [number, number, number][],
  };

  constructor() {
    const R = this.root;

    // Bright tropical outdoor sky dome visible through windows & open doors
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(220, 24, 16),
      new THREE.MeshBasicMaterial({ color: "#7ec4ff", side: THREE.BackSide })
    );
    R.add(skyDome);
    // Outdoor trees outside left windows
    for (let z = -8; z <= 8; z += 5.5) {
      box(R, 1.2, 5, 1.2, "#7a5233", -16.5, 2.5, z, 0.05);
      box(R, 4.8, 3.8, 4.8, "#56a83c", -16.5, 6.2, z, 0.06);
    }

    // Lighting: warm hemisphere + strong slanted sunlight from left windows (-X -> +X)
    const hemi = new THREE.HemisphereLight("#fff8eb", "#b8a68e", 1.25);
    R.add(hemi);
    this.sun = new THREE.DirectionalLight("#fff1cf", 2.3);
    this.sun.position.set(-24, 22, -4);
    this.sun.target.position.set(2, 0, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -22;
    sc.right = 22;
    sc.top = 22;
    sc.bottom = -22;
    sc.near = 2;
    sc.far = 75;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    R.add(this.sun);
    R.add(this.sun.target);

    // Fill light from front so faces facing +Z or -Z always read clearly in toon steps
    const fill = new THREE.DirectionalLight("#dcebff", 0.65);
    fill.position.set(10, 14, 16);
    R.add(fill);

    // Floor: 22 x 25 classroom
    const floorMat = new THREE.MeshToonMaterial({
      map: floorTileTex(),
      gradientMap: (toon("#ffffff") as THREE.MeshToonMaterial).gradientMap,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 25.0), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -1.2);
    floor.receiveShadow = true;
    R.add(floor);

    // Ceiling (y = 10.6) + ceiling lamp bars
    box(R, 22.6, 0.4, 25.2, "#f3efe6", 0, 10.8, -1.2, false);
    for (const z of [-6.5, 0.5, 6.8]) {
      for (const x of [-4.2, 4.2]) {
        box(R, 3.6, 0.16, 0.5, toon("#fffbe8", 0.65), x, 10.5, z, 0.03);
      }
    }

    const wallUpper = "#f5ebd6";
    const wallLower = "#8ab09a"; // classic Indonesian school two-tone green-cream wall

    // Front wall (z = -13.6)
    box(R, 22.4, 6.8, 0.45, wallUpper, 0, 7.2, -13.6, 0.05);
    box(R, 22.4, 3.8, 0.48, wallLower, 0, 1.9, -13.6, 0.05);

    // Back wall (z = +11.2)
    box(R, 22.4, 6.8, 0.45, wallUpper, 0, 7.2, 11.2, 0.05);
    box(R, 22.4, 3.8, 0.48, wallLower, 0, 1.9, 11.2, 0.05);

    // Left wall (x = -11.1) with 3 large window openings
    box(R, 0.45, 3.2, 25.0, wallLower, -11.1, 1.6, -1.2, 0.05); // sill height 3.2
    box(R, 0.45, 2.4, 25.0, wallUpper, -11.1, 9.4, -1.2, 0.05); // top header
    // Window pillars between 3 windows (windows centered at z = -7.2, -0.8, +5.6)
    for (const pz of [-11.6, -4.0, 2.4, 9.2]) {
      box(R, 0.48, 5.0, 2.2, wallUpper, -11.1, 5.7, pz, 0.04);
    }
    for (const wz of [-7.8, -0.8, 5.8]) {
      // Wooden window frame
      box(R, 0.62, 0.2, 4.4, "#6d482c", -11.05, 3.25, wz, 0.03);
      box(R, 0.62, 0.2, 4.4, "#6d482c", -11.05, 8.15, wz, 0.03);
      box(R, 0.55, 4.9, 0.18, "#6d482c", -11.05, 5.7, wz, 0.025);

      // Slanted volumetric sunlight shaft streaming diagonally into the classroom!
      const beamGeo = new THREE.BoxGeometry(11.5, 3.8, 3.7);
      const beamMat = new THREE.MeshBasicMaterial({
        color: "#ffe999",
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(-5.2, 4.0, wz + 0.4);
      beam.rotation.z = -0.46;
      R.add(beam);
      this.sunBeams.push(beam);
    }

    // Right wall (x = +11.1) with Front Door (z = -10.2) and Back Door (z = +7.8)
    // Door openings are width 2.8 (z from -11.6..-8.8 and +6.4..+9.2), height 6.6
    box(R, 0.45, 4.0, 25.0, wallUpper, 11.1, 8.6, -1.2, 0.05); // upper beam above doors
    // Wall segments around doors:
    // 1) Front corner z = -13.6..-11.6
    box(R, 0.46, 6.6, 2.0, wallUpper, 11.1, 3.3, -12.6, 0.04);
    // 2) Middle wall between front door (-8.8) and back door (+6.4) -> length 15.2, center -1.2
    box(R, 0.46, 3.8, 15.2, wallLower, 11.1, 1.9, -1.2, 0.05);
    box(R, 0.45, 2.8, 15.2, wallUpper, 11.1, 5.2, -1.2, 0.05);
    // 3) Back corner z = +9.2..+11.2
    box(R, 0.46, 6.6, 2.0, wallUpper, 11.1, 3.3, 10.2, 0.04);
    // Hallway floor outside right doors so open doors look into a corridor
    box(R, 6.0, 0.1, 25.0, "#cfc5b3", 14.1, -0.02, -1.2, false);
    box(R, 0.4, 10.6, 25.0, "#e5dac4", 17.0, 5.3, -1.2, false);

    // Front Door leaf (hinged at z = -11.5, swings open into hallway)
    box(R, 0.65, 6.7, 0.22, "#5c3b23", 11.05, 3.35, -11.6, 0.03);
    box(R, 0.65, 6.7, 0.22, "#5c3b23", 11.05, 3.35, -8.8, 0.03);
    box(R, 0.65, 0.24, 3.0, "#5c3b23", 11.05, 6.68, -10.2, 0.03);
    this.frontDoorPivot.position.set(11.05, 0, -11.5);
    R.add(this.frontDoorPivot);
    box(this.frontDoorPivot, 0.2, 6.45, 2.6, "#8a5632", 0, 3.25, 1.3, 0.035);
    box(this.frontDoorPivot, 0.34, 0.18, 0.35, "#d8b448", -0.1, 3.1, 2.25, 0.02);

    // Back Door leaf + TOILET arrow sign above it!
    box(R, 0.65, 6.7, 0.22, "#5c3b23", 11.05, 3.35, 6.4, 0.03);
    box(R, 0.65, 6.7, 0.22, "#5c3b23", 11.05, 3.35, 9.2, 0.03);
    box(R, 0.65, 0.24, 3.0, "#5c3b23", 11.05, 6.68, 7.8, 0.03);
    this.backDoorPivot.position.set(11.05, 0, 6.5);
    R.add(this.backDoorPivot);
    box(this.backDoorPivot, 0.2, 6.45, 2.6, "#8a5632", 0, 3.25, 1.3, 0.035);
    box(this.backDoorPivot, 0.34, 0.18, 0.35, "#d8b448", -0.1, 3.1, 2.25, 0.02);
    // "PINTU BELAKANG -> WC" sign above back door
    const wcTex = canvasTex(512, 160, (g) => {
      g.fillStyle = "#2b6cb0";
      g.fillRect(0, 0, 512, 160);
      g.strokeStyle = INK;
      g.lineWidth = 12;
      g.strokeRect(6, 6, 500, 148);
      g.fillStyle = "#ffffff";
      g.font = '900 58px "Segoe UI Black", Arial, sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("KE KAMAR MANDI ->", 256, 82);
    });
    const wcSign = new THREE.Mesh(geo(0.15, 0.9, 2.8), [
      toon("#2b6cb0"),
      new THREE.MeshBasicMaterial({ map: wcTex }),
      toon("#2b6cb0"),
      toon("#2b6cb0"),
      toon("#2b6cb0"),
      toon("#2b6cb0"),
    ]);
    wcSign.position.set(10.82, 7.45, 7.8);
    ink(wcSign, 0.15, 0.9, 2.8, 0.03);
    R.add(wcSign);

    // Green Chalkboard on Front Wall (z = -13.3)
    box(R, 11.6, 4.6, 0.22, "#6e472b", 0, 5.4, -13.32, 0.045); // frame
    const cbFace = new THREE.MeshBasicMaterial({ map: chalkboardTex() });
    const cbSide = toon("#1f4d36");
    const cb = new THREE.Mesh(geo(11.0, 4.0, 0.12), [cbSide, cbSide, cbSide, cbSide, cbFace, cbSide]);
    cb.position.set(0, 5.4, -13.22);
    R.add(cb);
    box(R, 11.4, 0.18, 0.42, "#6e472b", 0, 3.18, -13.15, 0.03); // chalk ledge
    // Wall clock above chalkboard
    const clk = new THREE.Mesh(geo(1.4, 1.4, 0.16), [
      toon("#333"),
      toon("#333"),
      toon("#333"),
      toon("#333"),
      new THREE.MeshBasicMaterial({ map: clockTex() }),
      toon("#333"),
    ]);
    clk.position.set(0, 8.65, -13.25);
    ink(clk, 1.4, 1.4, 0.16, 0.03);
    R.add(clk);

    // Teacher's Desk at front-left (x = -5.4, z = -10.2)
    box(R, 3.8, 0.22, 1.9, "#9e6334", -5.4, 2.35, -10.2, 0.04);
    box(R, 3.5, 2.25, 1.65, "#824f28", -5.4, 1.12, -10.2, 0.04);
    box(R, 0.9, 0.35, 0.7, "#c93b3b", -4.5, 2.6, -9.9, 0.025); // stack of books

    // Back wall bulletin boards ("MAJALAH DINDING" & "JADWAL PIKET")
    for (const [bx, title, bg, fg] of [
      [-4.6, "JADWAL PIKET", "#fff3c4", "#7a3e1d"],
      [3.2, "MADING KELAS", "#d8f3dc", "#1b4332"],
    ] as const) {
      const m = new THREE.Mesh(geo(4.6, 2.8, 0.16), [
        toon("#6e472b"),
        toon("#6e472b"),
        toon("#6e472b"),
        toon("#6e472b"),
        toon("#6e472b"),
        new THREE.MeshBasicMaterial({ map: noticeTex(title, bg, fg) }),
      ]);
      m.position.set(bx, 5.6, 10.9);
      ink(m, 4.6, 2.8, 0.16, 0.035);
      R.add(m);
    }

    // Student Desks & Chairs
    this.rikoChairGroup = buildDeskAndChair(R, this.seats.riko[0], this.seats.riko[2], "#3b82f6");
    buildDeskAndChair(R, this.seats.bagas[0], this.seats.bagas[2], "#ef4444");
    buildDeskAndChair(R, this.seats.siti[0], this.seats.siti[2], "#ec4899");
    // Empty partner desk next to Siti + extra seats
    buildDeskAndChair(R, 0.0, 1.8, "#10b981");
    buildDeskAndChair(R, 0.0, -2.6, "#f59e0b");
    const bookCols = ["#6366f1", "#14b8a6", "#f97316", "#8b5cf6", "#06b6d4", "#eab308"];
    this.seats.extras.forEach(([ex, , ez], i) => buildDeskAndChair(R, ex, ez, bookCols[i % bookCols.length]));

    // --- CAST (Roblox blocky style) ---
    const studentBase = (o: Partial<Look>): Look => ({
      skin: "#f0c29c",
      shirt: "#f8fafc",
      pants: "#5f7087", // Indonesian SMA grey uniform pants/skirt
      hair: "#1d1a18",
      tie: "#64748b",
      badge: "#eab308",
      ...o,
    });

    const riko = new Char(
      studentBase({
        skin: "#f2c7a5",
        hair: "#1a1716",
        hairStyle: "messy",
        tie: "#b91c1c",
      })
    );
    const bagas = new Char(
      studentBase({
        skin: "#e3ae84",
        hair: "#2c1d13",
        hairStyle: "spiky",
        vest: "#334155",
        tie: "#b91c1c",
      })
    );
    const siti = new Char(
      studentBase({
        skin: "#f3c7a2",
        hair: "#f1f5f9", // neat white school hijab
        hairStyle: "hijab",
        skirt: true,
        badge: "#facc15",
      })
    );
    const burina = new Char({
      skin: "#eab996",
      shirt: "#a85832", // warm Indonesian batik-terracotta teacher blazer
      vest: "#7c3aed", // accent scarf/collar
      pants: "#2d3142",
      hair: "#1f1815",
      hairStyle: "bun",
      glasses: true,
      skirt: true,
    });
    // Marker in Bu Rina's right hand
    box(burina.prop, 0.16, 0.16, 0.85, "#f8fafc", 0, 0, 0.25, 0.02);
    box(burina.prop, 0.18, 0.18, 0.24, "#16a34a", 0, 0, 0.68, 0.02);

    this.cast = { riko, bagas, siti, burina };
    Object.values(this.cast).forEach((ch) => R.add(ch.root));

    // Extra classmates so the panic stampede feels alive
    const extraLooks: Partial<Look>[] = [
      { skin: "#d9a078", hair: "#18181b", hairStyle: "short" },
      { skin: "#f1c6a6", hair: "#f8fafc", hairStyle: "hijab", skirt: true },
      { skin: "#c98e63", hair: "#291d16", hairStyle: "spiky" },
      { skin: "#efc19d", hair: "#3b2618", hairStyle: "short", skirt: true },
      { skin: "#e5b28a", hair: "#18181b", hairStyle: "messy" },
      { skin: "#f3c9a8", hair: "#f8fafc", hairStyle: "hijab", skirt: true },
    ];
    extraLooks.forEach((lk) => {
      const e = new Char(studentBase(lk));
      this.extras.push(e);
      R.add(e.root);
    });

    // --- SPECIAL EFFECTS ---
    // 1) Green stink cloud particles around Riko's back-row desk expanding forward
    const r = rng(99);
    const greenShades = ["#74e846", "#8ef25c", "#5ad136", "#a3f76d"];
    for (let i = 0; i < 26; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: greenShades[i % 4],
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), mat);
      m.visible = false;
      R.add(m);
      this.stinkPuffs.push({
        mesh: m,
        seed: r() * 100,
        ang: r() * Math.PI * 2,
        rad: 0.25 + r() * 0.85,
        rise: 0.6 + r() * 2.6,
      });
    }

    // 2) Brown liquid drops dripping down Riko's chair leg + small puddle under chair + splat on stand-up
    const brownMat = toon("#542d12");
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), brownMat);
      d.scale.set(0.85, 1.35, 0.85);
      d.visible = false;
      ink(d, 0.26, 0.38, 0.26, 0.025);
      R.add(d);
      this.brownDrops.push(d);
    }
    this.brownPuddle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.04, 18), brownMat);
    this.brownPuddle.position.set(this.seats.riko[0] - 0.52, 0.025, this.seats.riko[2] - 0.28);
    this.brownPuddle.visible = false;
    ink(this.brownPuddle, 1.1, 0.08, 1.1, 0.03);
    R.add(this.brownPuddle);

    this.floorSplat = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.05, 18), brownMat);
    this.floorSplat.position.set(this.seats.riko[0] + 0.15, 0.03, this.seats.riko[2] + 0.12);
    this.floorSplat.visible = false;
    ink(this.floorSplat, 1.5, 0.09, 1.5, 0.03);
    R.add(this.floorSplat);
  }
}
