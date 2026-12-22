/* ================================================================
   dugtrio.js — <dugtrio-viewer>, Dugtrio's CAD model.

   models/dugtrio.glb holds one node per moving piece, in the robot's
   own coordinates (millimetres, X across, Y up, Z forward). Belts,
   chain and balls are built here. Everything else, from shading to
   zoom, comes from robot.js.
================================================================ */
import * as T from './vendor/three.bundle.js';
import { RobotViewer } from './robot.js';

const RAD = Math.PI / 180;
const INTAKE = ['intake', 'iRoll', 'iNoodle', 'iDrop', 'iJack', 'iMotor', 'iBelt', 'iBelt2', 'iChain', 'transfer'];
const DRIVE = ['wheels', 'dLA', 'dLB', 'dLC', 'dRA', 'dRB', 'dRC', 'mLA', 'mLC', 'mRA', 'mRC', 'dBelts'];

const VIEWS = {
  home: { cam: [-735, 690, 1175], at: [45, 128, 170] },
  turret: {
    label: 'Turret & Shooters', parts: ['turret', 'shooter'], cam: [-460, 700, 980], at: [45, 190, 170], steps: [],
    on: 'shooter', anchor: [45, 350, 200], tag: [170, -90], small: [40, -110],
  },
  intake: {
    label: 'Intake & Transfer', parts: INTAKE, cam: [-330, 830, 1010], at: [40, 30, 260], steps: [], end: 6.6,
    spinFrom: -0.8, spinTo: 6.2, speed: 620,
    on: 'intake', anchor: [150, 62, 396], tag: [190, 70], small: [70, 165],
  },
  drive: {
    label: 'Drivetrain', parts: DRIVE, cam: [-800, 330, 520], at: [20, -30, 105], steps: [], spinFrom: -0.4, speed: 150,
    on: 'wheels', anchor: [-172, -40, 100], tag: [-120, 120], small: [-130, 100],
  },
  tilt: {
    label: 'Endgame Tilt', parts: ['tilt'], cam: [-420, 480, 860], at: [70, 20, 150], steps: [],
    on: 'tilt', anchor: [30, -50, 170], tag: [-330, -30], small: [-65, 345],
  },
};

/* A closed loop around pulleys, seen from the robot's left-hand side as (z, y).
   Pulleys go anticlockwise: [centre, pitch radius, direction]; -1 runs on the belt's back. */
class Loop {
  constructor(wheels) {
    const lines = wheels.map(([c, r, s], i) => {
      const [d, q, e] = wheels[(i + 1) % wheels.length], x = d[0] - c[0], y = d[1] - c[1];
      const a = Math.atan2(y, x) + Math.PI / 2 - Math.acos((s * r - e * q) / Math.hypot(x, y));
      const n = [Math.sin(a), -Math.cos(a)];
      return { a, from: [c[0] + s * r * n[0], c[1] + s * r * n[1]], to: [d[0] + e * q * n[0], d[1] + e * q * n[1]] };
    });
    this.legs = [];
    this.length = 0;
    const add = l => { l.s0 = this.length; this.length += l.len; this.legs.push(l); };
    wheels.forEach(([c, r, s], i) => {
      const { a, from, to } = lines[i], at = lines[(i + wheels.length - 1) % wheels.length].a;
      const turn = ((a - at) * s % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      add({ len: turn * r, c, r, s, at });
      add({ len: Math.hypot(to[0] - from[0], to[1] - from[1]), from, a });
    });
  }

  // Point on the loop and its direction of travel, `s` millimetres along
  at(s) {
    s = (s % this.length + this.length) % this.length;
    let l = this.legs[0];
    for (const q of this.legs) if (s >= q.s0) l = q; else break;
    s -= l.s0;
    if (l.from) { const x = Math.cos(l.a), y = Math.sin(l.a); return [l.from[0] + s * x, l.from[1] + s * y, x, y]; }
    const a = l.at + l.s * s / l.r;
    return [l.c[0] + l.s * l.r * Math.sin(a), l.c[1] - l.s * l.r * Math.cos(a), Math.cos(a), Math.sin(a)];
  }

  // Line a tooth up with a gap at `deg` on pulley i; then where the teeth fall on another pulley
  seat(i, deg) { const l = this.legs[i * 2]; this.start = l.s0 + (deg * RAD + Math.PI / 2 - l.at) * l.r; }
  phase(i) { const l = this.legs[i * 2]; return (l.at - Math.PI / 2 + (this.start - l.s0) / l.r) / RAD; }
}

// HTD timing belt with its rounded teeth: 5M or 3M
const HTD = { 5: { line: 0.57, tooth: 2.06, back: 1.17 }, 3: { line: 0.38, tooth: 1.17, back: 0.85 } };
class HTDBelt extends Loop {
  constructor(pitch, wheels, x0, x1) {
    super(wheels.map(([c, teeth, s = 1]) => [c, s > 0 ? teeth * pitch / 2 / Math.PI : teeth + HTD[pitch].back, s]));
    const { line, tooth, back } = HTD[pitch];
    this.teeth = Math.round(this.length / pitch);
    const step = this.length / this.teeth;
    this.rows = [];
    for (let i = 0; i < this.teeth; i++) for (const u of [-0.5, -0.3, -0.27, -0.2, -0.1, 0, 0.1, 0.2, 0.27, 0.3]) {
      this.rows.push([(i + u) * step, line + tooth * Math.sqrt(Math.max(0, 1 - (u / 0.3) ** 2))]);
    }
    const n = this.rows.length, index = [];
    for (let i = 0; i < n; i++) {
      const p = i * 4, q = (i + 1) % n * 4;        // each row: back x0, back x1, tooth x0, tooth x1
      for (const [u, v] of [[0, 1], [1, 3], [3, 2], [2, 0]]) index.push(p + u, p + v, q + v, p + u, q + v, q + u);
    }
    this.xs = [x0, x1, x0, x1];
    this.back = back;
    this.start = 0;
    this.pos = new Float32Array(n * 12);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
  }

  run(travel) {
    this.rows.forEach(([s, deep], i) => {
      const [z, y, dz, dy] = this.at(this.start + s + travel);
      for (let k = 0; k < 4; k++) {
        const off = k > 1 ? deep : -this.back, o = i * 12 + k * 3;
        this.pos[o] = this.xs[k];
        this.pos[o + 1] = y + dz * off;
        this.pos[o + 2] = z - dy * off;
      }
    });
    this.geometry.attributes.position.needsUpdate = true;
  }
}

// 8 mm roller chain: side plates that alternate wide and narrow, and a roller on every pin
class RollerChain extends Loop {
  constructor(wheels, x) {
    super(wheels);
    this.links = Math.round(this.length / 16) * 2;
    this.x = x;
    this.start = 0;
    this.pts = [];
    const index = [], h = this.length / this.links / 2;
    const prism = (link, ring, x0, x1) => {
      const o = this.pts.length, n = ring.length;
      for (const q of [x0, x1]) for (const [u, v] of ring) this.pts.push([link, u, v, q]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i); }
      for (let i = 1; i < n - 1; i++) index.push(o, o + i + 1, o + i, o + n, o + n + i, o + n + i + 1);
    };
    const arc = (c, r, a, b, n) => Array.from({ length: n }, (_, i) => { const t = (a + (b - a) * i / (n - 1)) * RAD; return [c + r * Math.cos(t), r * Math.sin(t)]; });
    const plate = [...arc(h, 3.5, -80, 80, 6), [0, 2.5], ...arc(-h, 3.5, 100, 260, 6), [0, -2.5]];
    for (let i = 0; i < this.links; i++) {
      const [a, b] = i % 2 ? [2.6, 3.7] : [1.5, 2.5];
      prism(i, plate, a, b); prism(i, plate, -b, -a);
      prism(i, arc(-h, 2.4, 0, 315, 8), -1.6, 1.6);
      prism(i, arc(-h, 1.3, 0, 315, 8), -4.2, 4.2);
    }
    this.pos = new Float32Array(this.pts.length * 3);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
  }

  run(travel) {
    const pins = Array.from({ length: this.links + 1 }, (_, i) => this.at(this.start + travel + i * this.length / this.links));
    this.pts.forEach(([i, u, v, q], k) => {
      const a = pins[i], b = pins[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = (b[0] - a[0]) / d, dy = (b[1] - a[1]) / d;
      this.pos[k * 3] = this.x + q;
      this.pos[k * 3 + 1] = (a[1] + b[1]) / 2 + u * dy + v * dz;
      this.pos[k * 3 + 2] = (a[0] + b[0]) / 2 + u * dz - v * dy;
    });
    this.geometry.attributes.position.needsUpdate = true;
  }
}

// Axles as (z, y), and the angle of a tooth gap on each CAD pulley, in degrees
const AXLE = { A: [-11.42, -42], B: [98.55, -44], C: [208.53, -41.9] };
const MOTOR = { A: [47.03, -44.98], C: [150.07, -45] };
const GAP = {
  L: { A24: 2.77, B24: -3.21, C24: 0, A30: 5.77, C30: 0, mA: -0.95, mC: 2.04 },
  R: { A24: 2.3, B24: -0.78, C24: 0, A30: 5.3, C30: 0, mA: -9.56, mC: -1.26 },
};
const LAYOUT = { L: { long: [-171.4, -165.4], short: [-133.5, -124.5] }, R: { long: [254.9, 260.9], short: [213.9, 222.9] } };
const IDLE = { low: [[72.6, -59], [124.5, -59]], high: [[124.6, -28.9], [72.5, -28.9]] };   // smooth bearings, 16 mm
const ROLL = [371.9, 61.44], NOODLE = [332.04, 133.78], JACK = [28.16, 10.5], IMOTOR = [105.02, -40.01];

/* Three balls through the intake, thirty positions a second. Simulated offline against the
   CAD's own ramp, cradle and walls. The first takes the near slot. Each later one runs into
   it under the mecanum rollers, is driven sideways along the ramp, and drops into a free slot. */
const RADIUS = 62.2, ENTER = [0, 1.75, 3.75], TINT = [0x7d3fa0, 0x7d3fa0, 0x1f9d63];
const PATHS = [
  '-78,-18,519,0,0,-3,0,0,-6,0,0,-8,0,0,-10,-1,0,-10,0,0,-11,0,0,-12,0,0,-11,0,0,-12,0,0,-12,0,0,-12,0,0,-12,0,0,-12,-1,0,-12,0,0,-12,0,0,-11,0,2,-12,0,4,-11,-1,7,-11,0,9,-9,-1,11,-7,0,11,-6,0,11,-5,-1,12,-5,0,11,-6,0,8,-8,0,7,-10,-1,5,-9,0,3,-10,0,3,-10,0,2,-10,0,-1,-10,0,-1,-9,0,-3,-8,0,-3,-7,0,-3,-5,0,-3,-4,0,-2,-3,0,-2,-2,0,-1,-1,0,0,0,0,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
  '-84,-18,520,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,-1,0,0,-5,0,0,-7,1,0,-9,0,0,-10,0,0,-11,1,0,-11,0,0,-11,0,0,-12,0,0,-12,1,0,-12,0,0,-12,0,0,-12,0,0,-12,0,0,-12,0,0,-12,0,1,-11,0,2,-12,0,6,-10,1,7,-9,1,8,-7,3,7,-6,5,8,-4,6,8,-3,7,8,-3,9,6,-2,9,4,-1,10,2,-1,9,1,-1,10,-1,0,10,-1,0,10,-1,1,10,1,0,10,0,0,10,0,0,10,-1,1,10,-1,0,10,-2,0,10,-1,0,10,0,0,10,2,0,10,1,0,10,0,0,10,0,0,10,-1,0,9,0,-1,8,4,-2,6,6,-4,4,7,-6,3,6,-8,2,6,-9,1,6,-9,0,4,-9,1,2,-10,0,2,-10,1,-1,-9,0,-1,-9,0,-3,-8,0,-3,-7,0,-3,-5,0,-3,-4,0,-2,-2,0,-2,-2,0,-1,-1,0,0,0,0,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
  '-76,-18,520,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,-1,0,0,-5,0,0,-7,-1,0,-9,0,0,-10,0,0,-11,-1,0,-11,0,0,-11,0,0,-12,0,0,-12,-1,0,-12,0,0,-12,0,0,-12,0,0,-12,0,0,-12,0,0,-12,0,1,-11,0,2,-12,0,6,-10,0,7,-9,1,8,-7,3,7,-6,5,8,-4,6,8,-3,7,8,-3,9,6,-2,9,4,-1,9,2,-1,10,1,-1,10,-1,0,10,-1,0,10,0,0,9,2,0,9,4,-3,6,6,-4,6,7,-6,3,6,-8,3,4,-9,1,4,-9,1,3,-9,0,3,-10,0,1,-10,0,-1,-9,-1,-2,-9,0,-3,-8,-1,-3,-6,0,-3,-5,0,-2,-3,-1,-2,-3,0,-2,-1,0,-1,-1,0,0,0,0,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0'
].map(p => { const v = p.split(',').map(Number); for (let i = 3; i < v.length; i++) v[i] += v[i - 3]; return v; });

const spin = ([z, y], deg) => new T.Matrix4().makeTranslation(0, y, z)
  .multiply(new T.Matrix4().makeRotationX(deg * RAD)).multiply(new T.Matrix4().makeTranslation(0, -y, -z));
// Smallest turn that brings a pulley's gap onto a belt tooth
const nudge = (from, to, teeth) => { const p = 360 / teeth; return ((to - from) % p + p * 1.5) % p - p / 2; };

class DugtrioViewer extends RobotViewer {
  get views() { return VIEWS; }
  get sunAt() { return [45, 150, 170]; }

  build() {
    const rubber = new T.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.8, flatShading: true });
    const steel = new T.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.55, roughness: 0.4, flatShading: true });
    const part = (name, items, mat) => {
      const g = new T.Group();
      g.name = name;
      for (const b of items) { b.run(0); const m = new T.Mesh(b.geometry, mat); m.frustumCulled = false; g.add(m); }
      return g;
    };
    // Drive: a 116-tooth belt snakes past four idlers to join each side's three axles,
    // and a short belt brings in each motor
    this.set = {};
    this.driveBelts = [];
    for (const k of ['L', 'R']) {
      const g = GAP[k], { long, short } = LAYOUT[k], [l0, l1] = IDLE.low, [h0, h1] = IDLE.high;
      const main = new HTDBelt(5, [[AXLE.A, 24], [l0, 8, -1], [AXLE.B, 24], [l1, 8, -1], [AXLE.C, 24], [h0, 8, -1], [AXLE.B, 24], [h1, 8, -1]], ...long);
      main.seat(0, g.A24);
      const b = nudge(g.B24, main.phase(2), 24), c = nudge(g.C24, main.phase(4), 24);
      const front = new HTDBelt(5, [[MOTOR.C, 18], [AXLE.C, 30]], ...short), rear = new HTDBelt(5, [[AXLE.A, 30], [MOTOR.A, 18]], ...short);
      rear.seat(0, g.A30);
      front.seat(1, g.C30 + c);
      Object.assign(this.set, {
        [`d${k}A`]: 0, [`d${k}B`]: b, [`d${k}C`]: c,
        [`m${k}A`]: nudge(g.mA, rear.phase(1), 18), [`m${k}C`]: nudge(g.mC, front.phase(0), 18),
      });
      this.driveBelts.push([main, 24 * 5], [rear, 30 * 5], [front, 30 * 5]);
    }
    // Intake: motor, chain, cross shaft, long belt to the noodles, short belt to the front roller
    this.feed = new HTDBelt(3, [[JACK, 30], [NOODLE, 33]], -171.4, -162.4);
    this.feed.seat(1, 2.98);
    this.nose = new HTDBelt(3, [[ROLL, 24], [NOODLE, 30]], 20.3, 28.3);
    this.nose.seat(1, -1.89);
    this.chain = new RollerChain([[JACK, 12.94, 1], [IMOTOR, 12.94, 1]], -102);
    const jack = nudge(5.06, this.feed.phase(0), 30);
    this.chain.seat(0, 35.39 + jack);
    Object.assign(this.set, { iJack: jack, iMotor: nudge(20.78, this.chain.phase(1), 10), iRoll: nudge(-3.93, this.nose.phase(0), 24) });
    return [part('dBelts', this.driveBelts.map(b => b[0]), rubber), part('iBelt', [this.feed], rubber), part('iBelt2', [this.nose], rubber), part('iChain', [this.chain], steel)];
  }

  // The balls, and the line each one leaves behind
  props(scene) {
    const holes = [];
    for (let i = 0; i < 26; i++) {                 // evenly spread over the ball
      const y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      holes.push(new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)));
    }
    const shell = new T.SphereGeometry(RADIUS, 48, 32);
    this.balls = PATHS.map((path, i) => {
      const mat = new T.MeshStandardMaterial({ color: TINT[i], roughness: 0.5, side: T.DoubleSide });
      mat.onBeforeCompile = s => {
        s.uniforms.holes = { value: holes };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;\nuniform vec3 holes[26];')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvec3 ballAt = normalize(vBall);\nfor (int i = 0; i < 26; i++) if (dot(ballAt, holes[i]) > 0.982) discard;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.35;');
      };
      const ball = new T.Mesh(shell, mat);
      ball.castShadow = ball.receiveShadow = true;
      ball.visible = false;
      // Roll it along its path once, keeping the turn at every step
      const turns = [new T.Quaternion()], pts = [];
      for (let f = 0; f < path.length; f += 3) {
        const p = new T.Vector3(path[f], path[f + 1], path[f + 2]);
        if (f) {
          const d = p.clone().sub(new T.Vector3(path[f - 3], path[f - 2], path[f - 1])), axis = new T.Vector3(d.z, 0, -d.x);
          const q = turns.at(-1).clone();
          if (axis.lengthSq() > 0.01) q.premultiply(new T.Quaternion().setFromAxisAngle(axis.normalize(), d.length() / RADIUS));
          turns.push(q);
        }
        if (!pts.length || p.distanceTo(pts.at(-1)) > 12) { p.frame = f / 3; pts.push(p); }
      }
      const curve = new T.CatmullRomCurve3(pts), seg = (pts.length - 1) * 2;
      const trail = new T.Mesh(new T.TubeGeometry(curve, seg, 4.5, 8, false), new T.MeshBasicMaterial({ color: TINT[i] }));
      // Tube rings are spaced by distance, so note how far along the ball is at each frame
      const far = [0];
      for (let f = 3; f < path.length; f += 3) far.push(far.at(-1) + Math.hypot(path[f] - path[f - 3], path[f + 1] - path[f - 2], path[f + 2] - path[f - 1]));
      trail.visible = false;
      trail.frustumCulled = false;
      scene.add(ball, trail);
      return { ball, trail, path, turns, far, seg };
    });
  }

  pose() {
    const turn = this.spin || 0, view = this.view, set = this.set, m = {};
    const drive = view === 'drive' ? turn : 0, feed = view === 'intake' ? turn : 0;
    for (const k of ['L', 'R']) {
      for (const a of ['A', 'B', 'C']) m[`d${k}${a}`] = spin(AXLE[a], drive - set[`d${k}${a}`]);
      for (const a of ['A', 'C']) m[`m${k}${a}`] = spin(MOTOR[a], drive * 30 / 18 - set[`m${k}${a}`]);
    }
    const noodle = feed, jack = noodle * 33 / 30;
    this.roll();
    // The front roller hangs from the noodle shaft and lifts just enough to let a ball under
    const lift = spin(NOODLE, -this.lift);
    m.iNoodle = spin(NOODLE, noodle);
    m.iJack = spin(JACK, jack - set.iJack);
    m.iMotor = spin(IMOTOR, jack - set.iMotor);
    m.iRoll = lift.clone().multiply(spin(ROLL, noodle * 30 / 24 - set.iRoll));
    m.iDrop = m.iBelt2 = lift;
    if (this.ranDrive !== drive) { this.ranDrive = drive; for (const [b, per] of this.driveBelts) b.run(-drive / 360 * per); }
    if (this.ranFeed !== feed) {
      this.ranFeed = feed;
      this.feed.run(-noodle / 360 * 99);
      this.nose.run(-noodle / 360 * 90);
      this.chain.run(-jack * RAD * 12.94);
    }
    for (const [name, g] of Object.entries(this.parts)) {
      if (m[name]) g.matrix.copy(m[name]); else g.matrix.identity();
      g.matrixWorldNeedsUpdate = true;
    }
    this.dirty = true;
  }

  // Put the balls where they are at this moment, and find how far they lift the roller
  roll() {
    const on = this.view === 'intake', t = this.anim ? this.anim.t : VIEWS.intake.end;
    let up = 0;
    this.balls.forEach(({ ball, trail, path, turns, far, seg }, i) => {
      const grow = on ? Math.min(1, Math.max(0, (t - ENTER[i] + 0.35) / 0.3)) : 0;
      ball.visible = grow > 0;
      const f = Math.min(turns.length - 1.001, Math.max(0, t * 30)), a = Math.floor(f), k = f - a;
      ball.position.set(...[0, 1, 2].map(j => path[a * 3 + j] + (path[a * 3 + 3 + j] - path[a * 3 + j]) * k));
      ball.quaternion.copy(turns[a]).slerp(turns[a + 1], k);
      ball.scale.setScalar(Math.max(0.001, grow));
      const gone = far[a] + (far[a + 1] - far[a]) * k;
      trail.visible = on && gone > 1;
      trail.geometry.setDrawRange(0, Math.floor(gone / far.at(-1) * seg) * 48);
      this.flex.ball.value[i].copy(ball.position).setY(ball.visible ? ball.position.y : 1e5);
      if (!ball.visible || ball.position.z < 260) return;
      for (let deg = up; deg < 12; deg += 0.25) {
        const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), z = ROLL[0] - NOODLE[0], y = ROLL[1] - NOODLE[1];
        up = deg;
        if (Math.hypot(NOODLE[0] + z * c - y * s - ball.position.z, NOODLE[1] + z * s + y * c - ball.position.y) >= RADIUS + 22.5) break;
      }
    });
    this.lift = up;
  }

  // Rubber noodle flaps bend around a ball instead of passing through it
  get flex() { return this.flexed ||= { ball: { value: [0, 1, 2].map(() => new T.Vector3(0, 1e5, 0)) } }; }
  start(model) {
    model.children.find(n => n.name === 'iNoodle')?.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.name = 'noodle'; } });
    super.start(model);
  }
  vertex(name, shader) {
    if (name !== 'noodle') return;
    shader.uniforms.ballAt = this.flex.ball;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 ballAt[3];')
      .replace('#include <project_vertex>', `
        vec4 inWorld = modelMatrix * vec4(transformed, 1.0);
        for (int i = 0; i < 3; i++) {
          vec3 away = inWorld.xyz - ballAt[i];
          float d = length(away);
          if (d < ${(RADIUS + 1).toFixed(1)}) inWorld.xyz = ballAt[i] + away / d * ${(RADIUS + 1).toFixed(1)};
        }
        vec4 mvPosition = viewMatrix * inWorld;
        gl_Position = projectionMatrix * mvPosition;`);
  }
}
customElements.define('dugtrio-viewer', DugtrioViewer);
