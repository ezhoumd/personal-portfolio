/* ================================================================
   david.js — <david-viewer>, David's CAD model.

   models/david.glb holds one node per moving piece, in the robot's own
   coordinates (millimetres, Y up). The CAD has no joint data, so every
   axis below was measured off its shafts, gears and rails. Belts, chain,
   strings, bar and backdrop are built here. Everything else, from
   shading to zoom, comes from robot.js.
================================================================ */
import * as T from './vendor/three.bundle.js';
import { RobotViewer, turnAbout, span } from './robot.js';
import { Loop, HTDBelt, RollerChain, nudge } from './dugtrio.js';

const RAD = Math.PI / 180;
const V = a => new T.Vector3(...a);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Turret frame: F is where the arm points, S sideways. The CAD leaves the turret turned 27.9 degrees
const F = [0.8838, 0, 0.4679], S = [0.4679, 0, -0.8838], UP = [0, 1, 0];
const MAST = [-118.7, 0, -20.4], SQUARE = 27.9;
const PIVOT = [-129.3, 307.5, 0.7], PITCH = 24.6;       // arm pivot, and how far the CAD has it raised
const D = [0.8036, 0.4163, 0.4254], N = [-0.3679, 0.9092, -0.1948];   // along the arm, and square to it
const LEVEL = -PITCH, SIDE = 61.12;                     // SIDE: how far PIVOT sits from the sideways origin
// Wrist and claw axes
const TWIST = [32.2, 389.3, 77.7], DIFF = [73.2, 413.6, 116.6], ROLL = [56.1, 385.1, 133];
const P = [0.89, 0.283, -0.359], Q = [0.383, -0.889, 0.249], A = [0.833, 0.216, -0.509];
const JAW_A = [124.2, 382.5, 200.6], JAW_B = [58.8, 316.6, 65.9], GAPE = 42;

const WHEEL = { F: [7.1, 102.47], B: [-244.5, 102.47] }, MOTOR = { F: [-67.31, 93.22], B: [-107.29, 93.22] };
const TREAD = 48;                                      // wheel radius
const FLOOR = WHEEL.F[1] - TREAD;
const RING = 100 / 24;                                 // turret ring to its motor pulley
const DRUM = 6.37;                                     // radius of the pulley that pulls the slides
const TOWER = 300;                                     // how far the hooks rise
const HUNG = 200;                                      // and how far up they stay once the robot is pulled in
const BAR = { x: -116.8, y: 311.5, r: 16 };            // bar's place in the hooks, turret square, hooks down

const SLIDE = ['x1', 'x2', 'xm', 'x3', 'slideBelt', 'sGear', 'sBevel', 'sShaft', 'sMotA', 'sMotB', 'armBelt'];
const WRIST = ['j1', 'dA', 'dB', 'j2', 'j3', 'jawA', 'jawB', 'pxA', 'pxB'];
const CLAW = ['j2', 'j3', 'jawA', 'jawB', 'pxA', 'pxB'];
const PIVOTS = ['boom', 'pMot', 'chain'];
const TOWERS = ['hBase', 'hL1', 'hL2', 'hL3', 'hR1', 'hR2', 'hR3', 'wL', 'wR', 'cords'];
const BASE = ['tBase', 'tPin', 'tMot', 'tDrive', 'ring'];
const WHEELS = ['wLF', 'wLB', 'wRF', 'wRB'], DRIVE = [...WHEELS, 'mLF', 'mLB', 'mRF', 'mRB', 'drive', 'odo', 'driveBelts'];

/* Arm & Claw poses, solved from the joint axes above so the claw lies flat on the floor to pick up
   and flat on the backdrop to place. The backdrop stands off to one side, so the mini turret (bend) squares up to it. */
const SPIN = 150;                                      // the pixels lie this far round from the backdrop
const START = { yaw: 25, lift: -6, reach: 60, bend: 41, wrist: -40, roll: -80 };
const HOVER = { yaw: 49.04 - SPIN, lift: -40.02, reach: 255.96, bend: -42.7, wrist: -84.89, roll: -64.63 };
const GRAB = { yaw: 49.04 - SPIN, lift: -49.69, reach: 285.27, bend: -42.48, wrist: -85.66, roll: -54.98 };
// GRAB tips the claw 3 degrees nose down to keep the wrist off the floor; FLAT is the same spot level, where the pixels lie
const FLAT = { yaw: 49.18 - SPIN, lift: -50.58, reach: 289.88, bend: -43.82, wrist: -88.19, roll: -54.08 };
const CARRY = { yaw: 51.27 - SPIN, lift: -2, reach: 90, bend: 10, wrist: -25, roll: -190 };
const NEAR = { yaw: -8.49, lift: -0.21, reach: 240.68, bend: 65.11, wrist: -125.07, roll: -61.78 };
const PLACE = { yaw: -3.7, lift: -6.79, reach: 280.05, bend: 64.18, wrist: -130.53, roll: -67.15 };
const DONE = { yaw: -8.49, lift: 2, reach: 60, bend: 30, wrist: -62, roll: -60 };
// Joint steps through a list of poses: [pose, from, until, { joint: [from, until] }]
const path = (start, ...legs) => legs.flatMap(([to, t0, t1, own = {}], i) => Object.keys(to).map(p => {
  const from = i ? legs[i - 1][0] : start;
  return [p, from[p], to[p], ...(own[p] || [t0, t1])];
}));
const SEAT = 12.7;                                     // pixels ride this far down the claw, flush with its lower plates
/* Backdrop, after AndyMark's CENTERSTAGE field drawings: a panel leaning back at 60 degrees on two legs, with a
   sunken scoring area, zigzag bottom edge, three tape lines and three AprilTags. Millimetres up its face from the floor. */
const LEAN = { foot: [116.3, FLOOR, 116.6], half: 325, inner: 287, seat: 195, rim: 945, top: 1005, deep: 14, column: 82 };
const FALL = 319;                                      // from where the claw leaves the pixels to the bottom row
const TAGS = [0xd97f18b49, 0xdd280910e, 0xe479e9c98];   // tag36h11, numbers 1 to 3
const plop = t => t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.14 * (t - 0.72) / 0.28 * (1 - (t - 0.72) / 0.28);   // slides, taps the edge
// At ease: arm a little up, wrist hanging and part turned. Used whenever the claw is not working
const REST = { lift: -12, reach: 60, bend: 30, wrist: -62, roll: -52 };
const rest = () => Object.entries(REST).map(([p, v]) => [p, v, v, 0, 0.1]);
const sprung = t => t >= 1 ? 1 : 1 - Math.exp(-8 * t) * Math.abs(Math.cos(9 * t));     // shoots up, taps its stop, settles
const EYE = { L: [-79.3, 292.5, -200.5], R: [-79.3, 300.5, 125.5] };   // string hole in each hook: (F, up, S)

const VIEWS = {
  home: { cam: [960, 640, 480], at: [-75, 225, 5] },
  arm: {
    label: 'Arm & Claw', parts: [...SLIDE, ...WRIST, ...PIVOTS, ...BASE, 'turn'], cam: [330, 620, 1230], at: [60, 330, 0],
    // Swings round to two pixels on the floor, picks them up, turns to the backdrop and lets them drop into its bottom row
    steps: [
      ['laid', 1, 1, 0, 0.1], ['floor', 1, 1, 0, 0.1], ['claw', 0, 1, 0.7, 1.4],
      ...path(START,
        [HOVER, 0.1, 1.6, { bend: [0.4, 1.7], wrist: [0.4, 1.6], roll: [0.4, 1.6] }],
        [GRAB, 1.75, 2.5],
        [CARRY, 3.1, 4.3, { yaw: [3.1, 3.2], reach: [3.2, 4.4], bend: [3.3, 4.7], wrist: [3.3, 4.6], roll: [3.3, 4.8] }],
        [NEAR, 4.8, 6.5, { yaw: [3.6, 5.8], lift: [4.6, 5.9], reach: [5, 6.5], bend: [4.8, 6.3], wrist: [4.8, 6.4], roll: [4.9, 6.5] }],
        [PLACE, 6.55, 7.2], [NEAR, 7.7, 8.5], [DONE, 8.9, 10.3, { reach: [8.45, 9.6] }]),
      ['claw', 1, 0, 2.55, 2.95], ['laid', 1, 0, 2.8, 3.05], ['board', 0, 1, 3.8, 4.6],
      ['claw', 0, 1, 7.3, 7.7], ['stick', 0, 1, 7.29, 7.3], ['drop', 0, 1, 8.15, 9, plop], ['claw', 1, 0, 8.6, 9.3],
    ],
    clear: { pxA: [-9, 0.5, 0], pxB: [-9, 0.5, 0] },
    follow: true, focus: [
      [-9, [...WRIST, 'turn', 'boom'], [0.35, 0.5, 0.8], 5], [1.3, [...CLAW, 'j1'], [0.3, 0.55, 0.78], 3.2],
      [3.1, [...WRIST, ...BASE, 'turn', 'boom'], [0.2, 0.36, 0.91], 2.8], [5, [...WRIST, 'tBase', 'boom', 'bars'], [-0.42, 0.36, 0.83], 2.4],
      [6.5, [...CLAW, 'j1'], [-0.62, 0.42, 0.66], 2.6], [8, [...WRIST, 'tBase', 'boom', 'bars'], [-0.5, 0.34, 0.8], 3],
    ],
    on: 'j1', anchor: [55, 425, 60], tag: [190, -70], small: [60, -150],
  },
  turret: {
    label: 'Turret', parts: BASE, cam: [430, 560, 900], at: [-100, 210, 0],
    // Close on the motor and ring pulley, then all the way round and back again
    steps: [...rest(), ['yaw', SQUARE, SQUARE - 70, 0.3, 1.5], ['yaw', SQUARE - 70, SQUARE + 380, 1.8, 4.6], ['yaw', SQUARE + 380, SQUARE - 25, 4.9, 7.2]],
    closeUp: 2.3, reveal: [[2.3, ['turn', ...SLIDE, ...WRIST, ...PIVOTS, ...TOWERS]], [6.4, 'all']], follow: true,
    focus: [[-9, ['tPin', 'tBase', 'tDrive'], [0.6, -0.2, 0.77], 5], [2.3, [...BASE, 'turn', 'boom', 'frame'], [0.42, 0.42, 0.8], 2.2]],
    on: 'tBase', anchor: [-60, 166, 80], tag: [-260, 60], small: [-150, 95],
  },
  hang: {
    label: 'Hang', parts: [...TOWERS, 'turn'], cam: [560, 520, 900], at: [-110, 300, 0],
    // Slides spring up, the robot backs onto the bar, then the winches wind the strings in
    steps: [
      ...rest(), ['yaw', SQUARE, SQUARE, 0, 0.1], ['away', 1, 1, 0, 0.1], ['floor', 0, 1, 0, 0.6], ['bar', 0, 1, 0.1, 0.9], ['slides', 0, 1, 1, 2.6, sprung], ['away', 1, 0, 2.6, 3.5], ['pull', 0, 1, 3.8, 6.4],
    ],
    reveal: [[2.3, 'all']], end: 8, follow: true,
    focus: [[-9, ['turn', 'boom', 'bars'], [0.55, 0.3, 0.78], 4], [2.4, ['bars', 'j3'], [0.5, 0.2, 0.84], 3]],
    on: 'hL3', anchor: [-170, 330, 120], tag: [-190, -60], small: [-60, -130],
  },
  drive: {
    label: 'Drivetrain', parts: DRIVE, cam: [420, 560, 760], at: [-118, 95, -20], steps: [], spinFrom: -0.4, speed: 250,
    on: 'drive', anchor: [59, 95, -90], tag: [170, 70], small: [130, 60],
  },
};

/* The flat belt that opens the slides. It winds from the drive pulley around the back and side of
   the arm, then zigzags: front of one stage, back of the next. Shortening it pushes every stage out.
   Coordinates are (along the arm from the pivot, sideways), with the stage each pulley rides on. */
const ZIGZAG = [
  [0, -90, DRUM, -1, 0], [-119, -54, 5, -1, 0], [-120, -1, 5, -1, 0], [-52, 10, 5, -1, 0], [68, 10, 5, -1, 0],
  [190, -1, 5, -1, 0], [-114, -15, 5, 1, 1], [191, -15, 5, -1, 1], [-112, -28, 5, 1, 2], [194, -28, 5, -1, 2],
  [-85, -42, 0.2, -1, 3], [-103, -46, 5, 1, 0],
];
class SlideBelt {
  constructor() {
    const rows = this.rows = ZIGZAG.length * 9, index = [];
    for (let i = 0; i < rows; i++) for (const [u, v] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      const p = i * 4, q = (i + 1) % rows * 4;
      index.push(p + u, p + v, q + v, p + u, q + v, q + u);
    }
    this.pos = new Float32Array(rows * 12);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
  }

  run(e) {
    const loop = new Loop(ZIGZAG.map(([a, s, r, turn, stage]) => [[a + stage * e, s], r, turn]));
    let o = 0;
    loop.legs.forEach((l, i) => {
      const n = i % 2 ? 1 : 8;                         // arcs get eight points, straights just their start
      for (let k = 0; k < n; k++) {
        const [a, s, da, ds] = loop.at(l.s0 + l.len * k / n * 0.9999);
        for (const [h, t] of [[13, -0.7], [19, -0.7], [13, 0.7], [19, 0.7]]) {
          const x = a - ds * t, z = s + SIDE + da * t;
          for (let j = 0; j < 3; j++) this.pos[o++] = PIVOT[j] + x * D[j] + z * S[j] + h * N[j];
        }
      }
    });
    this.geometry.attributes.position.needsUpdate = true;
  }
}

// Flat pieces of the backdrop: convex outlines in (across, up the face), between two heights off the panel
const U = [0.5, 0.86603, 0], OUT = [-0.86603, 0.5, 0];
const onFace = (z, u, n) => [0, 1].map(i => LEAN.foot[i] + u * U[i] + n * OUT[i]).concat(LEAN.foot[2] + z);
function slabs(list) {
  const pos = [];
  for (const [outline, n0, n1] of list) {
    const lo = outline.map(([z, u]) => onFace(z, u, n0)), hi = outline.map(([z, u]) => onFace(z, u, n1));
    outline.forEach((_, i) => {
      const j = (i + 1) % outline.length;
      pos.push(...lo[i], ...lo[j], ...hi[j], ...lo[i], ...hi[j], ...hi[i]);
      if (i > 1) pos.push(...hi[0], ...hi[i - 1], ...hi[i], ...lo[0], ...lo[i], ...lo[i - 1]);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  return g;
}
const rect = (z0, z1, u0, u1) => [[z0, u0], [z1, u0], [z1, u1], [z0, u1]];

// Part way from one placement to another
const mix = (a, b, k) => {
  if (k <= 0 || k >= 1) return k <= 0 ? a : b;
  const p = [new T.Vector3(), new T.Vector3()], q = [new T.Quaternion(), new T.Quaternion()], one = new T.Vector3();
  a.decompose(p[0], q[0], one);
  b.decompose(p[1], q[1], one);
  return new T.Matrix4().compose(p[0].lerp(p[1], k), q[0].slerp(q[1], k), one.set(1, 1, 1));
};

// Places a belt drawn in (first, second) coordinates and stretched along `third`
const lay = (mesh, first, second, third) => {
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(V(third), V(second), V(first));
  return mesh;
};

class DavidViewer extends RobotViewer {
  get views() { return VIEWS; }
  get sunAt() { return [-60, 200, -20]; }

  build() {
    const rubber = new T.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.8, flatShading: true });
    const steel = new T.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.55, roughness: 0.4, flatShading: true });
    const cord = new T.MeshStandardMaterial({ color: 0x2c4f9e, roughness: 0.8 });
    const group = (name, ...items) => { const g = new T.Group(); g.name = name; g.add(...items); return g; };
    const mesh = (b, mat) => { b.run(0); const m = new T.Mesh(b.geometry, mat); m.frustumCulled = false; return m; };
    const X = [1, 0, 0], Z = [0, 0, 1];
    this.set = {};
    // Drivetrain: 21-tooth motor pulleys to 23-tooth wheels. Gap angles were measured off the CAD
    const GAPS = { RF: [12.30, 11.98], RB: [8.76, 7.77], LF: [13.41, 7.87], LB: [3.67, 6.91] };
    this.belts = Object.entries(GAPS).map(([k, [motor, wheel]]) => {
      const z = k[0] === 'R' ? [-184.4, -178.4] : [137.6, 143.6];
      const b = new HTDBelt(5, [[MOTOR[k[1]], 21], [WHEEL[k[1]], 23]], ...z);
      b.seat(0, motor);
      this.set['w' + k] = nudge(wheel, b.phase(1), 23);
      return b;
    });
    // Turret: a 24-tooth pulley turns the ring
    this.ring = new HTDBelt(5, [[[39.62, 35.02], 24], [[MAST[2], MAST[0]], 100]], 138.5, 143.5);
    this.ring.seat(0, 2.92);
    // Arm: chain lifts it, belt from the lower shaft works the slides. Drawn in (F, up) coordinates
    const hub = [-113.95, 307.5];
    this.chain = new RollerChain([[hub, 35.73, 1], [[-212.7, 192.5], 17.98, 1]], 47.5);
    this.chain.seat(0, 5.28);
    this.set.pMot = nudge(4.37, this.chain.phase(1), 14);
    this.armBelt = new HTDBelt(5, [[hub, 30], [[-42.7, 192.5], 20]], -138, -129);
    this.armBelt.seat(0, 11.25);
    this.set.sShaft = nudge(9.91, this.armBelt.phase(1), 20);
    this.slideBelt = new SlideBelt();
    this.cords = ['L', 'R'].map(() => {
      const m = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 1, 10), cord);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      return m;
    });
    this.knots = [0, 1].map(() => new T.Mesh(new T.SphereGeometry(3.4, 12, 8), cord));
    return [
      group('driveBelts', ...this.belts.map(b => lay(mesh(b, rubber), X, UP, Z))),
      group('ring', lay(mesh(this.ring, rubber), Z, X, UP)),
      group('chain', lay(mesh(this.chain, steel), F, UP, S)),
      group('armBelt', lay(mesh(this.armBelt, rubber), F, UP, S)),
      group('slideBelt', mesh(this.slideBelt, rubber)),
      group('cords', ...this.cords, ...this.knots),
    ];
  }

  // Bar and backdrop: neither is in the CAD
  props(scene) {
    const add = (geometry, color, extra, into = scene) => {
      const mat = new T.MeshStandardMaterial({ color, roughness: 0.6, transparent: true, opacity: 0, ...extra });
      const m = new T.Mesh(geometry, mat);
      m.castShadow = m.receiveShadow = true;
      m.visible = into !== scene;
      into.add(m);
      return m;
    };
    this.bar = add(new T.CylinderGeometry(BAR.r, BAR.r, 700, 32), 0xb8252c);
    this.bar.rotation.x = Math.PI / 2;
    this.bar.position.set(BAR.x, BAR.y + TOWER, MAST[2]);
    this.ground = add(new T.CylinderGeometry(400, 400, 2, 96), 0xb9ab8c, { roughness: 1, depthWrite: false });
    this.ground.castShadow = false;
    this.ground.renderOrder = -1;
    this.ground.position.set(MAST[0], FLOOR - 1, MAST[2]);
    // Where the pixels lie before the claw takes them, and after it lets go
    this.seat = new T.Matrix4().makeTranslation(V(A).normalize().multiplyScalar(SEAT));
    this.floored = this.solve({ ...this.state0(), ...FLAT }).j3.multiply(this.seat);
    this.placed = this.solve({ ...this.state0(), ...PLACE }).j3.multiply(this.seat);
    this.board = this.backdrop(add);
    scene.add(this.board);
    this.box = { arm: new T.Box3().setFromObject(this.board), hang: new T.Box3().setFromObject(this.bar).expandByPoint(this.ground.position) };
    this.bars = { userData: { box: this.box.arm }, matrix: new T.Matrix4() };
  }

  backdrop(add) {
    const { half, inner, seat, rim, top, deep, column } = LEAN, board = new T.Group(), flat = { flatShading: true, roughness: 0.75 };
    const w = half - inner, corner = side => {
      const p = [[side * inner, rim]];
      for (let i = 0; i <= 8; i++) p.push([side * (inner + w * Math.cos(i * Math.PI / 16)), rim + (top - rim) * Math.sin(i * Math.PI / 16)]);
      return side > 0 ? p : p.reverse();
    };
    // Zigzag: one V per column, for the corner of a hexagon to sit in
    const teeth = [], peak = column / 2 * Math.tan(30 * RAD);
    for (let i = -3; i <= 3; i++) for (const side of [-1, 1]) {
      const p = [[i * column, seat], [i * column + side * column / 2, seat], [i * column + side * column / 2, seat + peak]];
      teeth.push([side > 0 ? p : p.reverse(), 0, deep]);
    }
    const slots = [-152, 0, 152];
    add(slabs([[rect(-half, half, 0, rim), -6, 0], [[...rect(-inner, inner, rim, top)], -6, 0], [corner(1), -6, 0], [corner(-1), -6, 0]]), 0x474b53, flat, board);
    add(slabs([
      [rect(-half, -inner, 0, rim), 0, deep], [rect(inner, half, 0, rim), 0, deep], [rect(-inner, inner, rim, top), 0, deep],
      [corner(1), 0, deep], [corner(-1), 0, deep], [rect(-inner, inner, 0, seat), 0, deep], [rect(-half, half, 0, 26), deep, deep + 5], ...teeth,
    ]), 0x2b2d32, flat, board);
    add(slabs([
      ...[394, 577, 761].map(u => [rect(-inner, inner, u - 12.7, u + 12.7), 0, 0.4]),
      ...slots.map(z => [rect(z - 38, z + 38, 62, 138), deep, deep + 0.5]),
    ]), 0xf3f1ea, flat, board);
    // Tags: a black border round six by six squares, read from the top left
    const ink = [], cell = 7.2;
    TAGS.forEach((code, t) => {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const edge = !r || !c || r > 6 || c > 6, bit = 35 - ((r - 1) * 6 + c - 1);
        if (!edge && Math.floor(code / 2 ** bit) % 2) continue;
        const z = slots[t] + (c - 4) * cell, u = 100 + (3 - r) * cell;
        ink.push([rect(z, z + cell, u, u + cell), deep + 0.5, deep + 0.9]);
      }
    });
    add(slabs(ink), 0x111214, flat, board);
    // Screws round the rim, and the two legs with their feet
    const steel = { metalness: 0.5, roughness: 0.4 }, rod = (a, b, r, color) => {
      const m = add(new T.CylinderGeometry(r, r, 1, 20), color, steel, board);
      m.matrixAutoUpdate = false;
      span(m, V(a), V(b));
    };
    for (const [z, u] of [[-1, 330], [-1, 620], [-1, 880], [1, 330], [1, 620], [1, 880]]) rod(onFace(z * (inner + w / 2), u, deep), onFace(z * (inner + w / 2), u, deep + 3), 6, 0xa9adb3);
    for (const z of [-150, 150]) rod(onFace(z, 975, deep), onFace(z, 975, deep + 3), 6, 0xa9adb3);
    for (const z of [-200, 200]) {
      const foot = [LEAN.foot[0] + 640, FLOOR + 8, LEAN.foot[2] + z];
      rod(onFace(z, 860, -8), foot, 11, 0xaebccb);
      rod([foot[0], FLOOR, foot[2]], [foot[0], FLOOR + 14, foot[2]], 30, 0x2a2c30);
    }
    board.visible = false;
    return board;
  }

  state0() { return { yaw: 0, lift: 0, reach: 0, bend: 0, wrist: 0, roll: 0, claw: 0, slides: 0, pull: 0, away: 0 }; }

  // Every group's place, for one set of joint values
  solve(s) {
    const m = {}, on = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));
    const go = (dir, d) => new T.Matrix4().makeTranslation(V(dir).multiplyScalar(d)), turn = turnAbout;
    const back = S.map(v => -v), stage = s.reach / 3;
    const mast = turn(MAST, UP, s.yaw), boom = on(mast, turn(PIVOT, back, s.lift));
    for (const k of ['turn', 'hBase', 'tBase', 'chain', 'armBelt', 'cords']) m[k] = mast;
    m.tPin = turn([35.02, 0, 39.62], UP, s.yaw * RING);
    m.tMot = turn([35.02, 102.5, 0], [0, 0, 1], s.yaw * RING);
    // Slides: the drive pulley sits on the arm, so its bevel gear turns with the lift as well
    const pull = s.reach / DRUM / RAD, gear = s.lift - pull;
    m.boom = m.slideBelt = boom;
    m.x1 = on(boom, go(D, stage));
    m.x2 = on(boom, go(D, stage * 2));
    m.xm = on(boom, go(D, stage * 2.5));
    m.x3 = on(boom, go(D, stage * 3));
    m.sBevel = on(boom, turn(V(PIVOT).addScaledVector(V(S), SIDE - 90).toArray(), N, pull));
    m.sGear = on(mast, turn(PIVOT, back, gear));
    const shaft = V(F).multiplyScalar(-42.7).add(V([0, 192.5, 0])).toArray(), motor = V(F).multiplyScalar(-212.7).add(V([0, 192.5, 0])).toArray();
    m.sShaft = on(mast, turn(shaft, back, gear * 1.5 - this.set.sShaft));
    m.sMotB = on(mast, turn(V(S).multiplyScalar(27.7).add(V([0, 192.5, 0])).toArray(), F, gear * 1.5));
    m.sMotA = on(mast, turn(V(S).multiplyScalar(-96.5).add(V([0, 192.5, 0])).toArray(), F, -gear * 1.5));
    m.pMot = on(mast, turn(motor, back, s.lift * 2 - this.set.pMot));
    // Wrist: a turntable, then a differential. Both servos together pitch it; against each other they roll it
    m.j1 = on(m.x3, turn(TWIST, N, s.bend));
    m.j2 = on(m.j1, turn(DIFF, P, s.wrist));
    m.j3 = on(m.j2, turn(ROLL, Q, s.roll));
    m.dA = on(m.j1, turn(DIFF, P, s.wrist + s.roll));
    m.dB = on(m.j1, turn(DIFF, P, s.wrist - s.roll));
    m.jawA = on(m.j3, turn(JAW_A, A, -s.claw * GAPE));
    m.jawB = on(m.j3, turn(JAW_B, A, s.claw * GAPE));
    m.pxA = m.pxB = m.j3;
    // Hang towers: three stages a side, sharing the travel
    this.rise = TOWER * s.slides - (TOWER - HUNG) * s.pull;
    for (const k of ['L', 'R']) for (const i of [1, 2, 3]) m[`h${k}${i}`] = on(mast, go(UP, this.rise * i / 3));
    const spool = V(F).multiplyScalar(-61.7).add(V([0, 239.3, 0])).toArray();
    m.wL = m.wR = on(mast, turn(spool, back, this.rise / 14 / RAD));
    return m;
  }

  // The hanging wrist is loose: it trails behind the turret as it spins
  tick(dt) {
    super.tick(dt);
    const s = this.state, w = this.loose ??= { side: [0, 0], nod: [0, 0] }, on = !calm && (this.view === 'turret' || this.view === 'hang');
    this.rock = on && s.pull > 0 ? (this.rock || 0) + dt : 0;
    const rate = on && dt ? (s.yaw - (this.wasYaw ?? s.yaw)) / dt : 0;
    this.wasYaw = s.yaw;
    const max = (v, m) => Math.max(-m, Math.min(m, v)), goal = { side: max(-rate * 0.05, 15), nod: max(Math.abs(rate) * 0.025, 8) };
    let moving = false;
    for (const k in w) {
      const q = w[k];
      for (let i = 0; i < 4; i++) { q[1] += ((goal[k] - q[0]) * 60 - q[1] * 7) * dt / 4; q[0] += q[1] * dt / 4; }
      if (Math.abs(q[0]) + Math.abs(q[1]) > 0.05) moving = true; else q[0] = q[1] = 0;
    }
    if (moving) this.pose();
  }

  pose() {
    const w = this.loose, s = w ? { ...this.state, bend: this.state.bend + w.side[0], wrist: this.state.wrist + w.nod[0] } : this.state, m = this.solve(s), view = this.view, turn = this.spin || 0;
    // Wheels: free running in their own view, and backing onto the bar in the hang
    const roll = (view === 'drive' ? -turn : 0) - s.away * 70 / TREAD / RAD;
    for (const k of ['LF', 'LB', 'RF', 'RB']) {
      m['w' + k] = turnAbout([...WHEEL[k[1]], 0], [0, 0, 1], roll - this.set['w' + k]);
      m['m' + k] = turnAbout([...MOTOR[k[1]], 0], [0, 0, 1], roll * 23 / 21);
    }
    const slide = this.slid !== s.reach, yaw = this.yawed !== s.yaw, lift = this.lifted !== s.lift;
    if (this.rolled !== roll) { this.rolled = roll; this.belts.forEach(b => b.run(roll / 360 * 115)); }
    if (yaw) { this.yawed = s.yaw; this.ring.run(s.yaw / 360 * 500); }
    if (lift) { this.lifted = s.lift; this.chain.run(s.lift * RAD * 35.73); }
    if (slide) { this.slid = s.reach; this.slideBelt.run(s.reach / 3); }
    if (lift || slide) this.armBelt.run((s.lift - s.reach / DRUM / RAD) / 360 * 150);
    // Strings, from each winch to the hole in the side of its hook, with a knot on the far side
    const at = (f, y, z) => V(F).multiplyScalar(f).addScaledVector(V(S), z).setY(y);
    [[-194.5, 'L', -4], [119.5, 'R', 4]].forEach(([w, k, out], i) => {
      const [f, y, z] = EYE[k];
      span(this.cords[i], at(-75.7, 239.3, w), at(f, y + this.rise, z));
      this.knots[i].position.copy(at(f, y + this.rise, z + out));
    });
    // The robot backs up to the bar, rises on it, and swings a little once it is off the floor
    this.air = s.pull * (TOWER - HUNG);
    const t = this.rock || 0, sway = calm ? 0 : Math.sin(t * 3.7) * (1.3 + 4.2 * Math.exp(-t / 3.2)) * Math.min(1, this.air / 60);
    const body = turnAbout([BAR.x, BAR.y + TOWER, 0], [0, 0, 1], sway)
      .multiply(new T.Matrix4().makeTranslation(s.away * 70, this.air, 0));
    const moved = s.away || s.pull;
    // Pixels lie on the floor, ride in the claw, then slide down the backdrop. They are hidden while they change places at the start
    if (s.laid || s.stick || view === 'arm') {
      const held = m.j3.clone().multiply(view === 'arm' ? this.seat : new T.Matrix4());
      const left = new T.Matrix4().makeTranslation(V(U).multiplyScalar(-FALL * s.drop)).multiply(this.placed);
      m.pxA = m.pxB = view !== 'arm' ? mix(held, left, s.stick) : s.stick > 0.1 ? left : mix(held, this.floored, s.laid);
    }
    const props = [[this.board, view === 'arm' ? s.board : 0], [this.bar, view === 'hang' ? s.bar : 0]];
    for (const [o, k] of props) {
      o.visible = k > 0;
      for (const p of o.material ? [o] : o.children) {
        if (p.material.transparent !== k < 1) { p.material.transparent = k < 1; p.material.needsUpdate = true; }
        p.material.opacity = k;
        p.castShadow = k > 0.6;
      }
    }
    this.ground.visible = (view === 'hang' || view === 'arm') && s.floor > 0;
    this.ground.scale.setScalar(view === 'arm' ? 2.1 : 1);
    this.ground.material.opacity = 0.5 * s.floor;
    this.bars.userData.box = this.box[view] || this.box.arm;
    for (const [name, g] of Object.entries(this.parts)) {
      if (m[name]) g.matrix.copy(m[name]); else g.matrix.identity();
      if (moved) g.matrix.premultiply(body);
      g.matrixWorldNeedsUpdate = true;
    }
    this.parts.pxA.visible = this.parts.pxB.visible = view !== 'hang' && view !== 'turret';
    this.dirty = true;
  }
}
customElements.define('david-viewer', DavidViewer);
