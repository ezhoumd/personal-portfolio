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
// Motion blur: fainter copies that fill in the turn between one frame and the next.
// Without it, parts this fast seem to flicker and even run backwards. [how far back, opacity]
const BLUR = [[0.25, 0.4], [0.5, 0.28], [0.75, 0.16]];
const INTAKE = ['intake', 'iRoll', 'iNoodle', 'iDrop', 'iFlaps', ...BLUR.flatMap((_, i) => [`iFlapsBlur${i}`, `iRollBlur${i}`]), 'iJack', 'iMotor', 'iBelt', 'iBelt2', 'iChain', 'transfer', 'lift', 'eCrank', 'eRod', 'eIdle'];
const LIFT = ['transfer', 'lift', 'eCrank', 'eRod', 'eIdle'], NOODLES = ['iNoodle', 'iFlaps'];
const KICKERS = ['kArm', 'kMid', 'kScoop'];
const GEARBOX = ['gPin', 'gA', 'gB', 'gC'];
const TURRET = ['turret', 'gBox', ...GEARBOX, ...GEARBOX.flatMap(k => BLUR.map((_, i) => k + 'Blur' + i)), 'shooter', 'sCup', 'sWheel', 'sBelts', 'sBands', 'sM1', 'sM2', 'sHood', 'sPin', 'sGear', ...KICKERS];
const TILT = ['tilt', 'tCover', 'tPlate', 'tBrackets', 'tA', 'tB', 'tC', 'tD', 'tArm'];
const DRIVE = ['wheels', 'dLA', 'dLB', 'dLC', 'dRA', 'dRB', 'dRC', 'mLA', 'mLC', 'mRA', 'mRC', 'dBelts'];

// The turret, in degrees from the way the CAD shows it: square to the robot, and aimed to fire
const SQUARE = 30, AIM = -20, INTRO = 0.9, HOLD = 35, FIRE = ['kick', HOLD, 100, 5.9, 6.15];

const VIEWS = {
  home: { cam: [-735, 690, 1175], at: [45, 128, 170] },
  turret: {
    label: 'Turret & Shooters', parts: TURRET, cam: [-460, 700, 980], at: [45, 190, 170],
    // The gearbox swings the turret out and snaps it back to 0. Then: load from below, take the
    // balls off the elevator, aim, set the hoods, fire
    steps: [
      ['yaw', 0, -90, 0, 0.9], ['yaw', -90, SQUARE, 1.05, 2.05], ['flat', 1, 1, 0, 0.1],
      ...[
        ['kick', -26, HOLD, 3.1, 3.6], ['lift', 0, 1, 1.9, 3], ['lift', 1, 0, 3.65, 4.2], ['yaw', SQUARE, AIM, 4.35, 4.85],
        ['hood', -20, -20, 0, 0.1], ['hood', -20, 2, 4.8, 5.15], ['hood', 2, -2, 5.2, 5.45], FIRE, ['kick', 100, -26, 6.5, 6.9],
      ].map(([p, a, b, t0, t1]) => [p, a, b, t0 + INTRO, t1 + INTRO]),
    ], end: 9.5, spinFrom: -9, speed: 430,
    clear: { sCup: [-0.5, 7.8, 0.1], transfer: [2.8, 5.2, 0], turret: [-0.5, 5.2, 0.12, false], gBox: [-0.5, 5.2, 0.12, false] },
    closeUp: 5.2, reveal: [[2.1, [...LIFT, ...NOODLES]], [5.35, 'all']],
    follow: true, focus: [
      [-9, ['bars'], [0.66, 0.5, -0.56], 5], [2, ['turret'], [-0.55, 0.5, -0.67], 4.5], [2.35, ['turret', 'lift'], [-0.86, 0.16, 0.5], 4],
      [2.95, ['bars'], [-0.84, -0.12, 0.42], 3.5], [3.95, ['bars'], [-0.88, -0.14, -0.46], 4.5], [5.2, ['turret'], [-0.6, 0.4, 0.7], 4],
      [6.4, ['frame', 'turret', 'bars'], [-0.5, 0.01, 0.86], 3.5],
    ],
    on: 'shooter', anchor: [45, 350, 200], tag: [170, -90], small: [40, -110],
  },
  intake: {
    label: 'Intake & Transfer', parts: INTAKE, cam: [-330, 830, 1010], at: [40, 30, 260], steps: [], end: 4.5,
    spinFrom: -0.5, spinTo: 4.2, speed: 1700, note: '0.35x speed',
    on: 'intake', anchor: [150, 62, 396], tag: [190, 70], small: [70, 165],
  },
  drive: {
    label: 'Drivetrain', parts: DRIVE, cam: [-800, 330, 520], at: [20, -30, 105], steps: [], spinFrom: -0.4, speed: 210,
    on: 'wheels', anchor: [-172, -40, 100], tag: [-120, 120], small: [-130, 100],
  },
  tilt: {
    label: 'Endgame Tilt', parts: TILT, cam: [560, 400, 420], at: [76, -42, 135],
    // The cover clears, the gears run, the arms push off the floor, and the robot tips back
    steps: [['tip', 0, 1, 0.9, 4.9], ['floor', 0, 1, 0, 0.8], ['glint', 1, 1, 0, 0.1], ['glint', 1, 0, 2.7, 3.4]], end: 5.8,
    clear: { tCover: [-0.5, 4.6, 0.1], tPlate: [-0.5, 4.6, 0.07], tBrackets: [-0.5, 4.6, 0] }, reveal: [[4.4, 'all']], closeUp: 2.7,
    follow: true, focus: [[-9, TILT, [0.72, 0.5, 0.42], 4], [2.7, 'all', [0.95, 0.15, 0.27], 2.2]],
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

// HTD timing belt with its rounded teeth: 5M or 3M. The 2 mm one runs too fast to see its teeth
const HTD = { 2: { line: 0.7, tooth: 0, back: 0.63 }, 5: { line: 0.57, tooth: 2.06, back: 1.17 }, 3: { line: 0.38, tooth: 1.17, back: 0.85 } };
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

/* The noodles: rubber tubes that sweep the balls in. Each one is laid out link by link from
   the shaft; a link that would enter a ball turns back, away from the direction of spin, until
   it lies along the surface. That way it curls over the ball like the real thing. */
const FLAPS = [                                    // x, and which side of the shaft it starts on
  [-139.9, 0], [-124.9, 1], [-109.9, 0], [-94.9, 1], [-79.9, 0], [-57.2, 1], [-42.2, 0], [-27.2, 1], [-6.2, 0], [10.3, 1], [48.3, 0],
  [63.3, 1], [81.2, 0], [96.2, 1], [117.2, 0], [132.2, 1], [147.2, 0], [169.9, 1], [184.9, 0], [199.9, 1], [214.9, 0], [229.9, 1],
];
class Noodles {
  constructor([z, y]) {
    Object.assign(this, { z, y, links: 16, sides: 12, from: 7, reach: 55.2, thick: 4.75 });
    const { links: n, sides: k } = this, per = (n + 2) * k + 1, index = [];
    FLAPS.forEach((_, f) => {
      const o = f * per;
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
        const a = o + i * k + j, b = o + i * k + (j + 1) % k;
        index.push(a, b, b + k, a, b + k, a + k);
      }
      for (let j = 0; j < k; j++) index.push(o + (n + 1) * k + j, o + (n + 1) * k + (j + 1) % k, o + per - 1);
    });
    this.per = per;
    this.pos = new Float32Array(FLAPS.length * per * 3);
    this.nor = new Float32Array(this.pos.length);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('normal', new T.BufferAttribute(this.nor, 3));
    this.geometry.setIndex(index);
  }

  // How far each link turns back, with the shaft at angle `a`, given the balls' outlines at this x
  curl(a, discs) {
    const step = (this.reach - this.from) / this.links, out = [];
    let z = this.z + this.from * Math.cos(a), y = this.y + this.from * Math.sin(a), bend = 0;
    const free = b => discs.every(d => Math.hypot(z + step * Math.cos(a + b) - d[0], y + step * Math.sin(a + b) - d[1]) >= d[2]);
    for (let i = 0; i < this.links; i++) {
      if (!free(bend)) {
        let lo = bend, hi = bend;
        while (!free(hi) && hi < bend + Math.PI) hi += 0.15;
        for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2; if (free(mid)) hi = mid; else lo = mid; }
        bend = hi;
      }
      out.push(bend);
      z += step * Math.cos(a + bend);
      y += step * Math.sin(a + bend);
    }
    return out;
  }

  run(turn, balls = [], eased = true) {
    const { links: n, sides: k, thick, per, pos, nor } = this, step = (this.reach - this.from) / n;
    FLAPS.forEach(([x, half], f) => {
      const a = (22.1 + half * 180 - turn) * RAD, discs = [];
      for (const b of balls) {
        const r = (RADIUS + thick) ** 2 - (b.x - x) ** 2;
        if (r > 0) discs.push([b.z, b.y, Math.sqrt(r)]);
      }
      const bends = this.curl(a, discs);
      // Let go of a ball over a few frames, not all at once
      if (eased && discs.length) for (const [lag, keep] of [[20, 0.75], [40, 0.5], [60, 0.25]]) {
        this.curl(a + lag * RAD, discs).forEach((b, i) => { bends[i] = Math.max(bends[i], b * keep); });
      }
      let z = this.z + this.from * Math.cos(a), y = this.y + this.from * Math.sin(a), o = f * per * 3;
      const put = (px, py, pz, nx, ny, nz) => { pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; o += 3; };
      let c = 0, s = 0;
      for (let i = 0; i <= n; i++) {
        const h = a + (bends[Math.max(0, i - 1)] + bends[Math.min(n - 1, i)]) / 2;
        c = Math.cos(h); s = Math.sin(h);
        for (let j = 0; j < k; j++) {
          const q = j / k * 2 * Math.PI, u = Math.cos(q), w = Math.sin(q);
          put(x + thick * u, y + thick * w * c, z - thick * w * s, u, w * c, -w * s);
        }
        if (i < n) { z += step * Math.cos(a + bends[i]); y += step * Math.sin(a + bends[i]); }
      }
      for (let j = 0; j < k; j++) { const q = j / k * 2 * Math.PI, w = Math.sin(q); put(x + thick * Math.cos(q), y + thick * w * c, z - thick * w * s, 0, s, c); }
      put(x, y, z, 0, s, c);
    });
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}

// Axles as (z, y), and the angle of a tooth gap on each CAD pulley, in degrees
const AXLE = { A: [-11.42, -42], B: [98.55, -44], C: [208.53, -41.9] };
const MOTOR = { A: [47.03, -44.98], C: [150.07, -45] };
const GAP = {
  L: { A24: 2.77, B24: -3.21, C24: 0, A30: 5.77, C30: 0, mA: -0.95, mC: 2.04 },
  R: { A24: 2.3, B24: -0.78, C24: 0, A30: 5.3, C30: 0, mA: -9.56, mC: -1.26 },
};
const LAYOUT = { L: { long: [-171.4, -165.4], short: [-129.8, -123.8] }, R: { long: [254.9, 260.9], short: [213.1, 219.1] } };
const IDLE = { low: [[72.6, -59], [124.5, -59]], high: [[124.6, -28.9], [72.5, -28.9]] };   // smooth bearings, 16 mm
const ROLL = [371.9, 61.44], NOODLE = [332.04, 133.78], JACK = [28.16, 10.5], IMOTOR = [105.02, -40.01];

/* Three balls through the intake, thirty positions a second. Simulated offline against the
   CAD's own ramp, cradle and walls. The first takes the near slot
   and the second the slot beside it. The mecanum rollers then slide the third between them,
   and it wedges them apart: the second ends in the far slot, the third in the middle. */
const RADIUS = 62.2, ENTER = [0.00, 1.03, 2.14], TINT = [0x7d3fa0, 0x7d3fa0, 0x1f9d63];
const PATHS = [
  '-78,-18,519,0,0,-6,0,0,-10,0,0,-14,-1,0,-16,0,0,-16,0,0,-17,0,0,-18,0,0,-17,0,0,-17,-1,0,-18,0,0,-17,0,4,-17,-1,8,-15,0,13,-13,-1,16,-9,0,17,-8,-1,16,-8,0,13,-11,0,9,-14,-1,5,-14,0,4,-15,0,0,-14,0,-2,-13,0,-4,-11,0,-5,-7,0,-3,-5,0,-3,-3,0,-1,-1,0,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
  '-84,-18,520,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,-6,1,0,-10,0,0,-14,0,0,-15,1,0,-17,0,0,-17,0,0,-17,1,0,-17,0,0,-18,0,0,-17,0,0,-17,0,3,-17,1,8,-15,1,11,-12,4,11,-8,8,11,-5,10,11,-4,13,8,-3,14,4,-1,14,0,-1,14,-1,0,14,1,0,13,6,-3,9,8,-7,6,9,-11,3,7,-13,2,5,-13,0,3,-14,0,0,-14,-1,-3,-13,-1,-4,-10,0,-5,-7,-1,-3,-4,0,-3,-3,0,-1,-1,0,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,0,5,2,1,7,1,1,6,0,0,6,1,0,5,0,0,6,1,0,5,1,0,4,0,0,5,1,0,4,0,0,4,0,0,4,1,0,4,0,0,4,0,0,4,0,0,4,0,0,4,-1,0,4,0,0,4,0,0,5,0,0,5,-1,0,5,-1,0,6,0,0,5,-1,0,4,0,0,4,-1,0,3,0,0,3,-1,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0',
  '-76,-18,520,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,-5,-1,0,-10,0,0,-13,0,0,-16,-1,0,-16,0,0,-17,0,0,-17,-1,0,-17,0,0,-18,0,0,-17,0,0,-18,0,3,-16,0,7,-15,1,11,-13,3,11,-8,7,11,-6,11,11,-4,12,9,-3,13,6,-2,9,6,-4,4,5,-4,3,3,-2,3,2,-3,3,1,-2,3,1,-2,3,2,-2,2,1,-2,3,1,-3,2,1,-2,2,1,-2,2,2,-3,2,1,-2,2,1,-3,2,2,-2,2,1,-3,2,2,-3,2,1,-3,2,1,-4,2,1,-4,3,1,-5,2,0,-6,3,0,-7,3,-2,-8,3,-3,-9,1,-3,-7,2,-4,-7,0,-3,-4,0,-2,-3,1,-2,-1,1,-1,-1,1,0,0,1,0,-1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0'
].map(p => { const v = p.split(',').map(Number); for (let i = 3; i < v.length; i++) v[i] += v[i - 3]; return v; });

/* Endgame: a servo turns a 1:8 gear train, and the last shaft swings four arms with rollers on
   the end. They push the floor away until the robot leans back on its rear wheels. The arms stop
   just past straight down, so the weight holds them there with the power off. */
const GEARS = { tA: [186.6, -47, 8], tB: [156.3, -36.6, -8], tC: [134.7, -47.1, 4], tD: [113.2, -36.6, -2], tArm: [91.6, -47.1, 1] };
const box = (...v) => new T.Box3(new T.Vector3(...v.slice(0, 3)), new T.Vector3(...v.slice(3)));
const NEAR_GEARS = box(166, 166, -52, 268, 222, 52), NEAR_KICKER = box(-150, 110, 50, -40, 285, 250), SKY = box(0, 0, 0, 440, 800, 300), CORE = box(40, 90, 160, 50, 100, 170);
const ORANGE = new T.MeshBasicMaterial({ color: 0xe5762f }).color;
const GLINT = new T.MeshBasicMaterial({ color: 0xb4c2d2 }).color;
const SWING = 82, FLOOR = -80, WHEEL = 36.08;      // degrees; floor height; wheel radius
const tipped = deg => {                            // the robot's lean, in degrees, with the arms at `deg`
  const [z, y] = GEARS.tArm, a = -deg * RAD, dz = 35.2, dy = -11.45;
  const rz = z + dz * Math.cos(a) - dy * Math.sin(a) - AXLE.A[0], ry = y + dz * Math.sin(a) + dy * Math.cos(a) - AXLE.A[1];
  const need = 8 - WHEEL;                          // roller centre against the rear axle, both on the floor
  let lo = 0, hi = 20;
  if (ry > need) return 0;
  for (let i = 0; i < 24; i++) { const q = (lo + hi) / 2; if (rz * Math.sin(q * RAD) + ry * Math.cos(q * RAD) < need) lo = q; else hi = q; }
  return lo;
};

/* Turret and shooters. Heights and depths are (z, y) with the turret square to the robot. The
   three flywheels share one axle, the hoods swing about it, and each kicker is a virtual four-bar:
   its scoop moves in an arc without tipping. */
const CENTRE = [45, 171], FLYWHEEL = [74.5, 256], HOOD_PIN = [285.5, 304.7], HOOD_SERVO = [303, 290], HOOD_RATIO = 9.2;
const KICK = { arm: [83, 194], mid: [87.2, 181.6], scoop: [92.2, 166.3] };
const MOTORS = { sM1: [19.7, 274], sM2: [4.8, 238] };
const RISE = 120, BAY = 140;                       // elevator travel; spacing of the shooters
const CRANK = [68.9, -39.6], ELBOW = [-51.05, -49.05], WRIST = [44.85, 21.35];   // elevator linkage, (x, y)
const SPEED = 2800, SLOW = SPEED / 6500;           // a 6.5 m/s shot, slowed down so you can follow it
const smooth = q => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q); };
// Height of a ball resting on its scoop, with the kicker at `deg`
const perch = deg => {
  const a = Math.atan2(KICK.scoop[1] - KICK.arm[1], KICK.scoop[0] - KICK.arm[0]), l = Math.hypot(KICK.scoop[0] - KICK.arm[0], KICK.scoop[1] - KICK.arm[1]);
  const z = 129 + l * (Math.cos(a + deg * RAD) - Math.cos(a)) - CENTRE[1], y = 167 + l * (Math.sin(a + deg * RAD) - Math.sin(a));
  return y + Math.sqrt(Math.max(0, RADIUS ** 2 - z * z));
};
const SEAT = [7, 7.5, 4.5];                        // how far each ball settles into its scoop
const NIP = 240;                                   // the flywheel takes the ball at this height
// When, during a kicker move, the balls reach a height
const reaches = ([, a, b, t0, t1], y) => {
  for (let q = 0; q < 1; q += 0.005) if (perch(a + (b - a) * (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2)) >= y) return t0 + (t1 - t0) * q;
  return t1;
};
const LAUNCH = reaches(FIRE, NIP + 6);
const swivel = ([x, z], deg) => new T.Matrix4().makeTranslation(x, 0, z)
  .multiply(new T.Matrix4().makeRotationY(deg * RAD)).multiply(new T.Matrix4().makeTranslation(-x, 0, -z));
// Moves a rod lying in the robot's x-y plane from a-b to c-d
const swing = (a, b, c, d) => new T.Matrix4().makeTranslation(c[0], c[1], 0)
  .multiply(new T.Matrix4().makeRotationZ(Math.atan2(d[1] - c[1], d[0] - c[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])))
  .multiply(new T.Matrix4().makeTranslation(-a[0], -a[1], 0));

const spin = ([z, y], deg) => new T.Matrix4().makeTranslation(0, y, z)
  .multiply(new T.Matrix4().makeRotationX(deg * RAD)).multiply(new T.Matrix4().makeTranslation(0, -y, -z));
// Smallest turn that brings a pulley's gap onto a belt tooth
const nudge = (from, to, teeth) => { const p = 360 / teeth; return ((to - from) % p + p * 1.5) % p - p / 2; };

/* The rubber band under each chamber, a one-way door. A rising ball drags it up and out of the
   way; once the ball's middle is well past, it slips underneath and snaps back. */
const DOORS = [[-140.7, 40.3], [139.3, 42.6], [-0.6, 41.5]], DOOR = { y: 158.5, half: 59, gap: 4, r: 1.7 };
const SLIP = reaches(['kick', -26, HOLD, 3.1, 3.6], 210);
class Bands {
  constructor() {
    this.n = 26; this.caps = 5; this.sides = 6;
    const ring = (this.n + this.caps) * 2, k = this.sides, index = [];
    DOORS.forEach((_, d) => {
      for (let i = 0; i < ring; i++) for (let j = 0; j < k; j++) {
        const a = d * ring * k + i * k + j, b = d * ring * k + i * k + (j + 1) % k, c = d * ring * k + (i + 1) % ring * k + j, e = d * ring * k + (i + 1) % ring * k + (j + 1) % k;
        index.push(a, c, b, b, c, e);
      }
    });
    this.pos = new Float32Array(DOORS.length * ring * k * 3);
    this.nor = new Float32Array(this.pos.length);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('normal', new T.BufferAttribute(this.nor, 3));
    this.geometry.setIndex(index);
    this.last = DOORS.map(() => null);
  }

  // One strand, as points from one clip to the other. `ball` is [u, y, w] or nothing
  strand(u0, w0, ball, since, keep) {
    const { y, half } = DOOR, r = RADIUS + DOOR.r, line = Array.from({ length: this.n }, (_, i) => -half + 2 * half * i / (this.n - 1));
    let push = null;
    if (ball) {
      const dw = w0 - ball[2], dy = y - ball[1], near = Math.hypot(dw, dy);
      if (near < r) {
        // The shortest way round the ball, plus the drag of rubber on plastic
        const a = Math.atan2(dy, dw), first = Math.acos(Math.min(1, dw / r)), drag = 0.75 * smooth((first - a) / (first * 1.3));
        const mw = ball[2] + r * Math.cos(a + drag) - w0, my = ball[1] + r * Math.sin(a + drag) - y, far = Math.hypot(mw, my);
        if (far > 0.05) {
          const s = [mw / far, my / far], sc = (ball[2] - w0) * s[0] + (ball[1] - y) * s[1];
          const side = (ball[2] - w0) * s[1] - (ball[1] - y) * s[0], q = Math.sqrt(Math.max(0, r * r - side * side));
          // Pulled tight over the ball: the upper hull of the clips and the ball's outline
          const pts = [[-half, 0]];
          for (let i = 1; i < 40; i++) {
            const u = -half + half * i / 20, k = q * q - (u - ball[0] + u0) ** 2, h = k > 0 ? sc + Math.sqrt(k) : 0;
            if (h > 0) pts.push([u, h]);
          }
          pts.push([half, 0]);
          const hull = [];
          for (const p of pts) {
            while (hull.length > 1) { const [a1, b1] = hull.slice(-2); if ((b1[0] - a1[0]) * (p[1] - a1[1]) >= (b1[1] - a1[1]) * (p[0] - a1[0])) hull.pop(); else break; }
            hull.push(p);
          }
          push = line.map(u => { let i = 1; while (i < hull.length - 1 && hull[i][0] < u) i++; const [a1, b1] = [hull[i - 1], hull[i]]; const h = a1[1] + (b1[1] - a1[1]) * (u - a1[0]) / (b1[0] - a1[0]); return [h * s[0], h * s[1]]; });
          keep.push = push;
        }
      }
    }
    // Let go: spring back and quiver
    if (!push && keep.push && since > 0 && since < 0.8) { const k = Math.exp(-since * 7) * Math.cos(since * 42); push = keep.push.map(([a, b]) => [a * k, b * k]); }
    return line.map((u, i) => [u0 + u, y + (push ? push[i][1] : 0), w0 + (push ? push[i][0] : 0)]);
  }

  run(balls = [], since = -1) {
    const { sides: k, caps, pos, nor } = this, { half, gap, r, y } = DOOR;
    let o = 0;
    DOORS.forEach(([u0, w0], d) => {
      const keep = this.last[d] ||= [{}, {}], b = balls[d] && [balls[d].x - CENTRE[0], balls[d].y, balls[d].z - CENTRE[1]];
      const cap = side => Array.from({ length: caps }, (_, i) => { const a = (i + 1) / (caps + 1) * Math.PI; return [u0 + side * (half + gap * Math.sin(a)), y, w0 - side * gap * Math.cos(a)]; });
      const loop = [...this.strand(u0, w0 - gap, b, since, keep[0]), ...cap(1), ...this.strand(u0, w0 + gap, b, since, keep[1]).reverse(), ...cap(-1)];
      loop.forEach((p, i) => {
        const a = loop[(i + loop.length - 1) % loop.length], c = loop[(i + 1) % loop.length];
        const t = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), n = new T.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize(), m = t.cross(n);
        for (let j = 0; j < k; j++) {
          const q = j / k * 2 * Math.PI, cs = Math.cos(q), sn = Math.sin(q);
          [CENTRE[0] + p[0], p[1], CENTRE[1] + p[2]].forEach((v, e) => { nor[o] = n.getComponent(e) * cs + m.getComponent(e) * sn; pos[o] = v + r * nor[o]; o++; });
        }
      });
    });
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}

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
    // Flywheels: a 2 mm belt from each motor
    this.shotBelts = [[4.5, 238.4, 74.2, -95], [20.1, 273.8, 75.4, 37], [6.1, 238.4, 75.9, 97]]
      .map(([z, y, fly, u]) => new HTDBelt(2, [[[z, y], 32], [[fly, 256.3], 20]], CENTRE[0] + u - 3, CENTRE[0] + u + 3));
    this.bands = new Bands();
    this.flaps = new Noodles(NOODLE);
    const flaps = part('iFlaps', [this.flaps], new T.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.75 }));
    flaps.children[0].userData.noShadow = true;    // sweeping shadows flicker over the balls
    this.blurs = BLUR.map(() => new Noodles(NOODLE));
    const blurs = this.blurs.map((b, i) => part(`iFlapsBlur${i}`, [b], new T.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.75, transparent: true, opacity: BLUR[i][1] })));
    const rolls = ['iRoll', ...GEARBOX].flatMap(k => BLUR.map(([, opacity], i) => {
      const g = this.model.children.find(n => n.name === k).clone();
      g.name = k + 'Blur' + i;
      const lines = [];
      g.traverse(o => {
        if (o.isLineSegments) lines.push(o);
        else if (o.isMesh) { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity }); }
      });
      lines.forEach(o => o.removeFromParent());
      return g;
    }));
    return [flaps, ...blurs, ...rolls, part('sBelts', this.shotBelts, rubber), part('sBands', [this.bands], new T.MeshStandardMaterial({ color: 0x141518, roughness: 0.6 })), part('dBelts', this.driveBelts.map(b => b[0]), rubber), part('iBelt', [this.feed], rubber), part('iBelt2', [this.nose], rubber), part('iChain', [this.chain], steel)];
  }

  start(model) {
    this.model = model;
    super.start(model);
    // Where a blurred copy lies flush with the real part, the real one wins
    BLUR.forEach((_, i) => ['iFlaps', 'iRoll', ...GEARBOX].map(k => `${k}Blur${i}`).forEach(k => this.parts[k].traverse(o => {
      if (o.isMesh) Object.assign(o.material, { polygonOffsetFactor: 4, polygonOffsetUnits: 8 });
    })));
  }

  // The flywheels are already up to speed when the turret comes into view
  play() {
    super.play();
    if (this.view === 'turret' && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.rate = 1;
  }

  // The balls, and the line each one leaves behind
  props(scene) {
    this.ground = new T.Mesh(new T.CylinderGeometry(410, 410, 2, 96), new T.MeshStandardMaterial({ color: 0xb9ab8c, roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
    this.ground.position.set(45, FLOOR - 1, 130);
    this.ground.receiveShadow = true;
    this.ground.renderOrder = -1;
    this.ground.visible = false;
    scene.add(this.ground);
    // An empty box: tells the following camera to leave room for the shot
    this.bars = { userData: {}, matrix: new T.Matrix4() };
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
    const noodle = feed + this.state.flat * 22.1, jack = noodle * 33 / 30;
    this.roll();
    // The front roller hangs from the noodle shaft and lifts just enough to let a ball under
    const lift = spin(NOODLE, -this.lift);
    m.iNoodle = spin(NOODLE, noodle);
    m.iJack = spin(JACK, jack - set.iJack);
    m.iMotor = spin(IMOTOR, jack - set.iMotor);
    m.iRoll = lift.clone().multiply(spin(ROLL, noodle * 30 / 24 - set.iRoll));
    m.iDrop = m.iBelt2 = lift;
    if (this.ranDrive !== drive) { this.ranDrive = drive; for (const [b, per] of this.driveBelts) b.run(-drive / 360 * per); }
    if (this.ranFeed !== noodle) {
      this.ranFeed = noodle;
      this.feed.run(-noodle / 360 * 99);
      this.nose.run(-noodle / 360 * 90);
      this.chain.run(-jack * RAD * 12.94);
    }
    const balls = view === 'intake' ? this.balls.filter(b => b.ball.visible).map(b => b.ball.position) : [];
    this.flaps.run(noodle, balls);
    const sweep = view === 'intake' ? (this.rate || 0) * VIEWS.intake.speed / 60 : 0;
    BLUR.forEach(([back], i) => {
      const a = noodle - sweep * back, name = `iRollBlur${i}`;
      this.parts[name].visible = this.parts[`iFlapsBlur${i}`].visible = sweep > 2;
      if (sweep <= 2) return;
      this.blurs[i].run(a, balls, false);
      m[name] = lift.clone().multiply(spin(ROLL, a * 30 / 24 - set.iRoll));
    });
    this.aim(m, view === 'turret' ? turn : 0);
    const { tip, floor } = this.state, arms = tip * SWING, lean = tipped(arms);
    for (const k in GEARS) m[k] = spin(GEARS[k], arms * GEARS[k][2]);
    // Leaning, the robot rides on its rear wheels, which sit 2 mm above the floor when level
    const body = new T.Matrix4().makeTranslation(0, (FLOOR + WHEEL - AXLE.A[1]) * Math.min(1, lean), 0).multiply(spin(AXLE.A, -lean));
    if (lean) for (const k in this.parts) m[k] = body.clone().multiply(m[k] || new T.Matrix4());
    for (const g of this.glints || []) g.color.set(0x0a1626).lerp(GLINT, this.state.glint);
    this.ground.visible = floor > 0;
    this.ground.material.opacity = 0.5 * floor;
    for (const [name, g] of Object.entries(this.parts)) {
      if (m[name]) g.matrix.copy(m[name]); else g.matrix.identity();
      g.matrixWorldNeedsUpdate = true;
    }
    this.dirty = true;
  }

  // Everything on the turret, and the elevator under it
  aim(m, turn) {
    const { yaw, lift, hood, kick } = this.state;
    const face = swivel(CENTRE, yaw - SQUARE), square = swivel(CENTRE, SQUARE);
    // CAD position -> square to the robot -> turn on its own axle -> face the target
    const on = (...own) => own.reduce((a, b) => a.multiply(b), face.clone()).multiply(square);
    m.shooter = m.sCup = on();
    m.sBelts = m.sBands = face;
    this.bands.run(this.loads, this.view === 'turret' ? this.since : -1);
    m.sWheel = on(spin(FLYWHEEL, -turn));
    for (const k in MOTORS) m[k] = on(spin(MOTORS[k], -turn * 20 / 32));
    m.sHood = on(spin(FLYWHEEL, -hood));
    m.sPin = on(spin(HOOD_PIN, hood * HOOD_RATIO));
    m.sGear = on(spin(HOOD_SERVO, -hood * HOOD_RATIO));
    m.kArm = on(spin(KICK.arm, -kick));
    m.kMid = on(spin(KICK.arm, -kick), spin(KICK.mid, -kick));
    m.kScoop = on(spin(KICK.arm, -kick), spin(KICK.scoop, kick));
    // The kickers work in the dark under the turret, so they light up while they do. So does the gearbox
    const now = this.anim ? this.anim.t : 1e9, t = this.view === 'turret' ? now : 1e9;
    const glow = [[GEARBOX, smooth((t + 0.8) / 0.5) * (1 - smooth((t - 2.3) / 0.4))], [KICKERS, smooth((t - 3.2) / 0.4) * (1 - smooth((t - 7.8) / 0.4))]];
    if (this.lit !== glow[0][1] + glow[1][1] * 2) {
      this.lit = glow[0][1] + glow[1][1] * 2;
      for (const [names, lit] of glow) for (const k of names) for (const q of this.parts[k].userData.mats) {
        if (!q.emissive) continue;
        q.userData.own ||= q.color.clone();
        q.color.copy(q.userData.own).lerp(ORANGE, lit);
        q.emissive.copy(ORANGE).multiplyScalar(lit * 0.4);
      }
    }
    // Two servo stages: 60 to 20 teeth, then 35 to the ring's 212
    m.gPin = swivel([219.5, -4], -yaw * 212 / 35);
    for (const [k, at] of [['gA', [193, -22]], ['gB', [199, -28]], ['gC', [238, 22]]]) m[k] = swivel(at, yaw * 212 / 35 * 20 / 60);
    // How far the turret moved since the last frame, for the gears' motion blur
    const step = yaw - (this.yawed ?? yaw);
    this.yawed = yaw;
    BLUR.forEach(([back], i) => {
      const was = yaw - step * back, on = this.view === 'turret' && Math.abs(step) > 0.6;
      m['gPinBlur' + i] = swivel([219.5, -4], -was * 212 / 35);
      for (const [k, at] of [['gA', [193, -22]], ['gB', [199, -28]], ['gC', [238, 22]]]) m[k + 'Blur' + i] = swivel(at, was * 212 / 35 * 20 / 60);
      for (const k of GEARBOX) this.parts[k + 'Blur' + i].visible = on;
    });
    if (this.ranShot !== turn) { this.ranShot = turn; for (const b of this.shotBelts) b.run(turn / 360 * 40); }
    // Elevator: a crank and a rod push it up its rails
    const up = lift * RISE, top = [WRIST[0], WRIST[1] + up], dx = top[0] - CRANK[0], dy = top[1] - CRANK[1], d = Math.hypot(dx, dy);
    const a = Math.hypot(ELBOW[0] - CRANK[0], ELBOW[1] - CRANK[1]), b = Math.hypot(ELBOW[0] - WRIST[0], ELBOW[1] - WRIST[1]);
    const q = Math.atan2(dy, dx) + Math.acos(Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const elbow = [CRANK[0] + a * Math.cos(q), CRANK[1] + a * Math.sin(q)];
    m.lift = new T.Matrix4().makeTranslation(0, up, 0);
    m.eCrank = swing(CRANK, ELBOW, CRANK, elbow);
    m.eRod = swing(ELBOW, WRIST, elbow, top);
    const back = Math.atan2(ELBOW[1] - CRANK[1], ELBOW[0] - CRANK[0]) - q;     // the second gear turns the other way
    m.eIdle = swing([107.3, -39.6], [108.3, -39.6], [107.3, -39.6], [107.3 + Math.cos(back), -39.6 + Math.sin(back)]);
    this.bars.userData.box = this.view !== 'turret' ? CORE : now < 2.2 ? NEAR_GEARS : now < 5.2 ? NEAR_KICKER : SKY;
  }

  // Loaded in the elevator, handed to the kickers, then fired
  shoot() {
    const t = (this.anim ? this.anim.t : VIEWS.turret.end) - INTRO, { yaw, lift, kick, hood } = this.state;
    const face = swivel(CENTRE, yaw - SQUARE), grow = smooth((t - 1.15) / 0.35) * (1 - smooth((t - 8.1) / 0.4));
    this.since = t - SLIP;
    this.balls.forEach(({ ball, trail, path, turns }, i) => {
      trail.visible = false;
      ball.visible = grow > 0;
      if (!ball.visible) return;
      const last = path.length - 3, side = [-1, 1, 0][i], got = t > 3 ? 1 : smooth(lift * 1.4 - 0.4);
      const p = new T.Vector3(path[last], path[last + 1] + lift * RISE, path[last + 2]);
      if (t > 3) p.y = Math.max(p.y, Math.min(NIP, perch(kick) - SEAT[i]));
      p.x += (CENTRE[0] + side * BAY - p.x) * got;
      p.z += (CENTRE[1] - p.z) * got;
      let roll = 0;
      if (t > LAUNCH) {
        // Rolled up between flywheel and hood, then off the hood's tip into free flight
        const s = (t - LAUNCH) * SPEED, from = Math.atan2(NIP - FLYWHEEL[1], CENTRE[1] - FLYWHEEL[0]), to = (51.5 + hood) * RAD, r = 97;
        const arc = (to - from) * r, a = from + Math.min(s, arc) / r, free = Math.max(0, s - arc) / SPEED;
        p.z = FLYWHEEL[0] + r * Math.cos(a) - SPEED * Math.sin(a) * free;
        p.y = FLYWHEEL[1] + r * Math.sin(a) + SPEED * Math.cos(a) * free - 4900 * SLOW * SLOW * free * free;
        roll = s / RADIUS;
      }
      this.loads[i] = t < LAUNCH && p.clone();
      ball.position.copy(p).applyMatrix4(face);
      ball.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), (yaw - SQUARE) * RAD)
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), roll)).multiply(turns.at(-1));
      ball.scale.setScalar(grow);
    });
  }

  // Put the balls where they are at this moment, and find how far they lift the roller
  roll() {
    const on = this.view === 'intake', t = this.anim ? this.anim.t : VIEWS.intake.end;
    let up = 0;
    this.lift = 0;
    this.loads = [];
    if (this.view === 'turret') return this.shoot();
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
      if (!ball.visible || ball.position.z < 260) return;
      for (let deg = up; deg < 12; deg += 0.25) {
        const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), z = ROLL[0] - NOODLE[0], y = ROLL[1] - NOODLE[1];
        up = deg;
        if (Math.hypot(NOODLE[0] + z * c - y * s - ball.position.z, NOODLE[1] + z * s + y * c - ball.position.y) >= RADIUS + 22.5) break;
      }
    });
    this.lift = up;
  }
}
customElements.define('dugtrio-viewer', DugtrioViewer);
