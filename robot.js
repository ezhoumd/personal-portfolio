/* ================================================================
   robot.js — <robot-viewer>, the articulated Blastoise model, and the
   viewer it shares with the other robots.

   models/blastoise.glb holds one node per rigid group, all drawn in the
   robot's own coordinates (millimetres, Y up) at the CAD's rest pose.
   JOINTS says how the groups hang together; pose() moves them. The CAD
   file has no joint data, so axes and pivots were measured off its
   shafts, gears and tubes.

   To change a motion, edit VIEWS: each step is
     [part, from, to, start seconds, end seconds]
================================================================ */
import * as T from './vendor/three.bundle.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = a => new T.Vector3(...a);
const RAD = Math.PI / 180;

const REST = 18.62;                                    // boxtube angle in the CAD, degrees
const TUBE = [Math.cos(REST * RAD), Math.sin(REST * RAD), 0];
const RAIL = [0.15, 0.989, 0];                         // hang slides lean 8.6 degrees forward
const WRIST = [-0.74, -0.25, 0.63];
const JAW = [-0.83, -0.07, 0.56];

// name: [parent, pivot, axis] turns, or [parent, direction, millimetres] slides
const JOINTS = {
  boom: [null, [-136, 146, -181], [0, 0, 1]],
  x1: ['boom', TUBE, 165], x2: ['x1', TUBE, 175], x3: ['x2', TUBE, 165],
  j1: ['x3', [312, 264, -181], [-0.32, 0.95, 0]],
  j2: ['j1', [301, 295, -181], WRIST],
  j3: ['j2', [397, 386, -64], WRIST],
  j4: ['j3', [374, 404, -53], [0.45, 0.52, 0.73]],
  jawA: ['j4', [387, 433, -31], JAW],
  jawB: ['j4', [399, 414, -25], JAW],
  stickL: [null, [-163, 199, -87], [0, 1, 0]],
  stickR: [null, [-163, 199, -275], [0, 1, 0]],
  // Each slide is fixed to the chassis at its light blue bracket. The dark
  // hook plate (A) is the last stage, so it travels furthest.
  sLA: [null, RAIL, 340], sLB: [null, RAIL, 255], sLC: [null, RAIL, 170], sLD: [null, RAIL, 85],
  sRA: [null, RAIL, 340], sRB: [null, RAIL, 255], sRC: [null, RAIL, 170], sRD: [null, RAIL, 85],
  latchL: [null, [78, 210, -36], RAIL], latchR: [null, [78, 210, -325], RAIL],
  wFL: [null, [142.5, 42, 0], [0, 0, 1]], wFR: [null, [142.5, 42, 0], [0, 0, 1]],
  wBL: [null, [-145.5, 42, 0], [0, 0, 1]], wBR: [null, [-145.5, 42, 0], [0, 0, 1]],
  // Arm drive: the tube's spool shares the pivot's axis
  spool: [null, [-136, 145.65, 0], [0, 0, 1]], pvMotor: [null, [-130.06, 22.91, 0], [0, 0, 1]],
  bxOut: [null, [-24.85, 52.75, 0], [0, 0, 1]], bxIdle: [null, [-50.58, 44.17, 0], [0, 0, 1]],
  bxA: [null, [-72.24, 29.09, 0], [0, 0, 1]], bxB: [null, [-28.91, 29.09, 0], [0, 0, 1]],
  // Drive motor gears: front and back, left and right
  mFL: [null, [59.9, 25.3, 0], [0, 0, 1]], mBL: [null, [15.9, 25.3, 0], [0, 0, 1]],
  mFR: [null, [59.9, 25.3, 0], [0, 0, 1]], mBR: [null, [15.9, 25.3, 0], [0, 0, 1]],
  // PTO: a servo horn and link swing the arm, which carries a gear around the
  // spool and down between the two motor gears
  ...Object.fromEntries(['L', 'R'].flatMap(k => [
    ['pArm' + k, [null, [60.5, 73.2, 0], [0, 0, 1]]],
    ['pGear' + k, ['pArm' + k, [38, 46.1, 0], [0, 0, 1]]],
    ['pSpool' + k, [null, [60.5, 73.2, 0], [0, 0, 1]]],
    ['pEnc' + k, [null, [91.2, 88.7, 0], [0, 0, 1]]],
    ['pHorn' + k, [null, [40.5, 108.2, 0], [0, 0, 1]]],
    ['pBeam' + k, ['pHorn' + k, [69, 121.4, 0], [0, 0, 1]]],
  ])),
};
const ARM = ['mount', 'boom', 'x1', 'x2', 'x3', 'j1', 'j2', 'j3', 'j4', 'jawA', 'jawB', 'spool', 'cable'];
// Pivot motor and chain, and the gearbox and belt that turn the spool
const ARMDRIVE = ['armdrive', 'pvMotor', 'chain', 'bxA', 'bxB', 'bxIdle', 'bxOut', 'armbelt'];
const WHEELS = ['wFL', 'wFR', 'wBL', 'wBR', 'mFL', 'mFR', 'mBL', 'mBR', 'power', 'belts'];
const PTO = ['L', 'R'].flatMap(k => ['pArm', 'pGear', 'pSpool', 'pEnc', 'pHorn', 'pBeam'].map(p => p + k));
const HANG = [...PTO, 'hang', 'latchL', 'latchR', 'stickL', 'stickR', 'hookL', 'hookR', 'sLA', 'sLB', 'sLC', 'sLD', 'sRA', 'sRB', 'sRC', 'sRD'];

const LATCH = 90;            // degrees a servo latch turns to free its slide
const SHUT = 92;             // degrees each jaw closes from the CAD's open pose
const GRIP = 0.44;           // claw opening with its jaws just touching the hooks
const CLAP = [33.4, 36.6];       // degrees the left and right hook arms swing to meet in the middle
// Where the claw takes the clapped hooks, reaching up from underneath
const GRASP = { lift: -REST, reach: -0.1434, yaw: 47.6, bend: 132.35, wrist: -42.41, roll: 99.2, clap: 1 };
// Small arm in line with the boxtube, wrist tipped forward and down over the bar
const STRAIGHT = { bend: -18.4, wrist: -105 };
// Claw hooks resting on the high bar, at its real height of 36 inches and straight
// above the low bar at 20 inches
const ONBAR = { ...GRASP, lift: 55.41, reach: 0.3162, bend: STRAIGHT.bend, wrist: -107.56 };
const MOUTH = [-7, 324, -181];                         // centre of the claw hooks' curve while clapped
const HOLE = { L: [67.5, 321, -168], R: [63.5, 321, -193] };   // where each string ties on, while clapped
const SEAT = [176, 203];     // bar pocket in the slide hooks, slides down
const PULLED = 0.87;         // slide height with those hooks pulled down onto the low bar
// Each string leaves its hook, runs over the pair of pulleys at the back, and winds on the spool
const STRING = z => [[-46, 131, z], [-30, 93, z], [60.5, 93, z]];
// The four second pull up to the high bar, 20 poses a second: x and y in millimetres, tilt in
// tenths of a degree. Worked out ahead of time from the CAD's outline: the string winds in over
// the back pulleys while the robot leans on the low bar, scrapes up past it, then swings free.
const PULL_AT = 11.4, PULL = [0,0,0,0,0,0,0,0.1,0,0,0.2,0,0.1,0.5,0,0.2,1.1,0,0.3,1.8,0,0.4,2.9,0,0.7,4.3,0,0.9,6.1,0,1.3,8.4,0,1.7,11.2,0,2.2,14.6,0,2.8,18.6,0,3.6,23.5,0,4.4,29.1,0,5.4,35.5,0,6.4,42.5,0,7.6,50.3,0,9,58.9,0,10.5,68.3,0,12.1,78.4,0,13.7,89.1,0,15.3,100.1,0,16.7,111.4,0,17.9,123,0,19,134.8,0,19.8,146.8,0,20.4,159.1,-1,20.7,171.6,-2,20.2,184.3,-4,18.6,197.4,-7,15.6,211.1,-12,11.3,225.2,-19,6,239.7,-27,0.7,254.1,-37,-3.9,268.1,-48,-7.7,281.7,-60,-11.5,295.4,-74,-15.8,309.4,-87,-20.7,323.9,-101,-25.5,338.6,-115,-30,353.4,-128,-33.9,368,-140,-36.7,382.3,-151,-37.7,395.6,-161,-36.7,407.9,-169,-34.2,419.2,-176,-31.1,430.4,-181,-28,441.7,-184,-25.3,453.4,-186,-22.7,465.3,-187,-20.2,477.1,-188,-17.6,488.9,-188,-15.2,500.7,-188,-12.9,512.3,-188,-10.1,523.4,-188,-7,533.8,-188,-3.7,543.9,-188,-0.4,553.6,-188,3.3,562.5,-188,8.2,569.8,-188,14.5,575,-189,21.9,578.5,-190,29.7,580.8,-192,37.7,582.2,-195,45.9,582.8,-200,54.4,582.6,-206,62.6,582.2,-213,69.8,582.2,-220,75.9,582.7,-228,81.2,583.6,-235,86.3,584.5,-241,91.3,585.2,-245,97,585.5,-247,104.3,584.9,-245,114,583.4,-238,126.3,581,-226,141.1,578,-208,158,575,-185,176.6,572.2,-160,196.3,570.1,-132,216.6,568.9,-103,236.8,568.9,-74,256.5,570,-46,275.3,572.1,-19,292.6,575,5,308.2,578.3,28,321.7,581.8,48,333.1,585.2,65,342.2,588.2,78,349,590.5,88,353.5,592,95,355.8,592.5,98,355.8,592,98,353.8,590.6,95,349.9,588.3,88,344.1,585.2,79,336.7,581.6,68,327.8,577.7,55,317.8,573.5,40,306.7,569.4,24,294.9,565.5,7,282.7,561.9,-10,270.4,558.7,-27,258.1,555.9,-44,246.3,553.6,-60,235.1,551.8,-75,224.8,550.4,-89,215.6,549.3,-101,207.6,548.5,-112,201,547.9,-120,195.7,547.5,-127,192,547,-132,189.7,546.7,-135,188.9,546.3,-136,189.5,545.9,-135,191.4,545.4,-132,194.6,545,-128,198.9,544.6,-122,204.2,544.2,-115,210.3,543.9,-107,217,543.7,-98,224.2,543.6,-89,231.7,543.6,-79,239.4,543.8,-69,247.1,544.1,-59,254.5,544.6,-49,261.6,545.2,-40,268.3,545.9,-31,274.4,546.7,-23,279.8,547.4,-16,284.4,548.1,-10,288.2,548.7,-5,291.2,549.2,-1,293.2,549.6,2,294.4,549.8,4,294.8,549.9,4,294.3,549.8,3,293,549.6,2,291,549.2,-1,288.4,548.8,-4,285.2,548.2,-9,281.5,547.6,-14,277.5,547,-19,273.1,546.5,-25,268.6,545.9,-31,264,545.4,-37,259.5,544.9,-43,255,544.5,-49,250.7,544.2,-54,246.8,544,-59,243.2,543.8,-64,239.9,543.6,-68,237.2,543.5,-72,235,543.5,-75,233.2,543.4,-77,232,543.4,-79,231.4,543.4,-80,231.2,543.4,-80,231.6,543.4,-79,232.4,543.4,-78,233.7,543.4,-77,235.3,543.5,-74,237.3,543.5,-72,239.6,543.6,-69,242.1,543.7,-66,244.7,543.8,-62,247.4,544,-58,250.2,544.2,-55,252.9,544.3,-51,255.6,544.6,-48,258.1,544.8,-44,260.5,545,-41,262.6,545.2,-38,264.5,545.4,-36,266.1,545.5,-34,267.4,545.7,-32,268.4,545.8,-31,269.1,545.9,-30,269.4,545.9,-29,269.5,545.9,-29,269.2,545.9,-30,268.7,545.8,-30,267.9,545.7,-32,266.9,545.6,-33,265.7,545.5,-34,264.3,545.3,-36,262.8,545.2,-38,261.2,545,-40,259.6,544.9,-43,257.9,544.7,-45,256.3,544.6,-47,254.7,544.5,-49,253.2,544.3,-51,251.8,544.2,-53,250.5,544.2,-54,249.4,544.1,-56,248.4,544,-57,247.7,544,-58,247.1,543.9,-59,246.7,543.9,-59,246.5,543.9,-60,246.5,543.9,-60,246.7,543.9,-59,247.1,543.9,-59,247.6,544,-58,248.2,544,-57,248.9,544.1,-56,249.8,544.1,-55,250.7,544.2,-54,251.7,544.2,-53,252.7,544.3,-52,253.7,544.4,-50,254.6,544.5,-49,255.6,544.5,-48,256.5,544.6,-47,257.3,544.7,-45,258.1,544.7,-44,258.7,544.8,-44,259.3,544.8,-43,259.7,544.9,-42,260,544.9,-42,260.2,544.9,-42,260.3,544.9,-41,260.3,544.9,-42,260.2,544.9,-42,260,544.9,-42,259.7,544.9,-42,259.3,544.8,-43,258.8,544.8,-43,258.3,544.8,-44,257.8,544.7,-45,257.2,544.7,-46,256.6,544.6,-46,256,544.6,-47,255.4,544.5,-48,254.8,544.5,-49,254.3,544.4,-49,253.7,544.4,-50,253.3,544.3,-51];
function pulled(t) {
  const last = PULL.length / 3 - 1, u = Math.min(last, Math.max(0, t * 20)), i = Math.min(last - 1, Math.floor(u)), f = u - i;
  return [0, 1, 2].map(k => {                     // smooth curve through the poses
    const [a, b, c, d] = [-1, 0, 1, 2].map(n => PULL[Math.min(last, Math.max(0, i + n)) * 3 + k]);
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  });
}
const RAISED = -40;          // PTO arm angle when it is clear of the motor gears

// The link between servo horn and PTO arm: horn and link angles for an arm angle
function linkage(deg) {
  const spin = ([x, y], d) => [x * Math.cos(d * RAD) - y * Math.sin(d * RAD), x * Math.sin(d * RAD) + y * Math.cos(d * RAD)];
  const horn = [28.5, 13.2], link = [20, -44.1];                    // at the CAD's engaged pose
  const [ax, ay] = spin([28.5, 4.1], deg), dx = 60.5 + ax - 40.5, dy = 73.2 + ay - 108.2;
  const r = Math.hypot(...horn), l = Math.hypot(...link), d = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx) + Math.acos((r * r + d * d - l * l) / (2 * r * d));
  const b = Math.atan2(dy - r * Math.sin(a), dx - r * Math.cos(a));
  const h = a / RAD - Math.atan2(horn[1], horn[0]) / RAD;
  return [h, b / RAD - Math.atan2(link[1], link[0]) / RAD - h];
}

const VIEWS = {
  home: { cam: [620, 520, 900], at: [100, 190, -181] },
  drive: {
    label: 'Drivetrain', parts: ['drive', ...WHEELS], cam: [470, 520, 640], at: [0, 45, -181], steps: [], spinFrom: 0,   // the 'shell' plates ghost so the wheels show
    on: 'drive', anchor: [150, 60, -2], tag: [190, 40],
  },
  arm: {
    label: 'End Effector', parts: [...ARM, ...ARMDRIVE], cam: [560, 480, 1330], at: [225, 300, -120],
    on: 'j4', anchor: [405, 425, -30], tag: [150, 60], small: [-10, -120],
    steps: [
      // Starts flat, folded and fully retracted. The CAD rests with every tube
      // stage already out about 45 mm, hence the negative reach.
      ['lift', -REST, 35 - REST, 0.3, 1.6], ['reach', -0.27, 0.38, 1.0, 2.5],
      ['yaw', -130, -18, 1.3, 2.9], ['bend', 25, -45, 1.7, 3.1], ['wrist', 0, -35, 2.1, 3.3], ['claw', 0, 1, 2.9, 3.5],
    ],
  },
  hang: {
    label: 'Hang', parts: [...HANG, ...ARM], cam: [700, 520, 1000], at: [50, 250, -181], follow: true,
    // From each time on, the camera frames these parts: [time, parts, looking from, speed]
    focus: [
      [-9], [2, ['stickL', 'stickR', 'hookL', 'hookR', 'j2', 'j3', 'j4', 'jawA', 'jawB']], [3.75, null, null, 11],
      [7.1, ['pSpoolL', 'pHornL', 'pGearL', 'mFL', 'mBL', 'wFL'], [0.12, 0.3, 1], 2.6],
      [9.9, 'all', null, 4],
    ],
    reveal: [[7.3, WHEELS], [15.2, 'all']],      // the drive for the PTO, then the full robot
    spinFrom: 8.9, spinTo: 14.8, end: 16.4, barsAt: 1.3, cardAt: 11.4,
    on: 'hang', anchor: [160, 300, -40], tag: [-230, -150],
    steps: [
      // Servo latches let go, the slides run up, then pull down onto the low bar
      ['latch', 0, 1, 0.3, 0.8], ['slides', 0, 1, 0.7, 1.4],
      ['slides', 1, PULLED, 1.7, 2.3], ['latch', 1, 1 - 75 / LATCH, 1.7, 2.3],
      // The hook arms clap together and the claw comes up under the pair
      ['clap', 0, 1, 1.9, 2.6],
      ['lift', GRASP.lift, GRASP.lift, 0, 0.1], ['reach', GRASP.reach + 0.05, GRASP.reach, 2.5, 3.2], ['yaw', GRASP.yaw, GRASP.yaw, 0, 0.1],
      ['bend', GRASP.bend + 6, GRASP.bend, 2.5, 3.2], ['wrist', GRASP.wrist - 30, GRASP.wrist, 2.5, 3.2], ['roll', GRASP.roll, GRASP.roll, 0, 0.1],
      ['claw', 1, GRIP, 3.2, 3.5], ['grab', 0, 1, 3.5, 3.51],
      // Up and over to full extension while the hook arms swing clear, then onto the high bar
      ['lift', GRASP.lift, ONBAR.lift + 5, 3.6, 5.1], ['clap', 1, 0, 3.6, 4.4],
      ['bend', GRASP.bend, STRAIGHT.bend, 3.6, 5.3], ['wrist', GRASP.wrist, ONBAR.wrist, 4.5, 5.8],
      ['reach', GRASP.reach, 0.4, 4.9, 6],
      ['lift', ONBAR.lift + 5, ONBAR.lift, 6.2, 6.9], ['reach', 0.4, ONBAR.reach, 6.3, 6.9], ['bar', 0, 1, 6.9, 6.91],
      // The PTO drops into the drive motors, which then turn the spools too
      ['pto', 0, 1, 8.2, 8.8],
      // Let go, retract, drop the pivot and fold in
      ['claw', GRIP, 1, 10.4, 10.7], ['plumb', 0, 1, 10.6, 11.3],
      ['lift', ONBAR.lift, ONBAR.lift + 6, 10.7, 11.2], ['reach', ONBAR.reach, -0.27, 10.9, 11.9],
      ['wrist', ONBAR.wrist, 0, 10.8, 12], ['bend', STRAIGHT.bend, 130, 11, 12.4],
      ['lift', ONBAR.lift + 6, 40 - REST, 11.3, 12.7], ['claw', 1, 0, 11.5, 12.2],
      // Wind the string in (see PULL). The slides draw the robot up as far as half way, then stay put
      ['pull', 0, 1, PULL_AT, PULL_AT + 0.001], ['slides', PULLED, 0.437, PULL_AT, 13.451],
      // The folded arm lies down flat just after the low bar has gone past its nose
      ['lift', 40 - REST, -REST, 13.2, 14.7],
    ],
  },
};

const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
// The hang plays faster than its timeline until the pull-up, which stays a true four seconds
const pace = t => t < 7 ? 1.7 : t < 10.4 ? 1.5 : Math.max(1, 1.5 - (t - 10.4) * 0.5);
const ZOOM = matchMedia('(pointer: coarse)').matches ? 'pinch' : 'scroll';
const HOLD = 1.25;           // zoomed in past this, the camera stays where the visitor put it
const LEAD = 0.8;            // seconds to reach a sequence's starting pose
const REST_POSE = {
  lift: 0, reach: 0, yaw: 0, bend: 0, wrist: 0, roll: 0, claw: 0, slides: 0, clap: 0, latch: 0, grab: 0, pto: 0, bar: 0, plumb: 0, pull: 0,
  tip: 0, floor: 0, glint: 0, flat: 0, hood: 0, kick: 0,   // Dugtrio's endgame and shooters
  away: 0, board: 0, stick: 0, laid: 0, drop: 0,                            // David's approach to the bar, backdrop and pixels
};

// Drive belts, built here because the CAD's are single solids: a toothed loop
// around the motor pulley (a) and the wheel pulley (b) that can run
class Belt {
  constructor(a, b, z0, z1, valley, ra = 18.7, rb = 20.3, pitch = ra * Math.PI / 12) {
    this.a = a; this.b = b; this.ra = ra; this.rb = rb;
    this.scale = pitch / 4.9;
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    this.phi = Math.atan2(dy, dx);
    this.beta = Math.acos((this.ra - this.rb) / d);
    this.straight = Math.sqrt(d * d - (this.ra - this.rb) ** 2);
    this.arcA = this.ra * (2 * Math.PI - 2 * this.beta);
    this.arcB = this.rb * 2 * this.beta;
    this.length = this.arcA + this.arcB + 2 * this.straight;
    const teeth = Math.round(this.length / pitch);
    this.start = this.ra * (valley * RAD - this.phi - this.beta);
    // One tooth, as [distance along the belt, height above its back]
    const shape = [[0, 3.2], [0.12, 2.9], [0.22, 2.2], [0.3, 1.3], [0.36, 1.1], [0.64, 1.1], [0.7, 1.3], [0.78, 2.2], [0.88, 2.9]];
    this.row = [];
    for (let i = 0; i < teeth; i++) for (const [u, h] of shape) this.row.push([(i + u) * this.length / teeth, h]);
    const n = this.row.length, index = [];
    this.pos = new Float32Array(n * 12);
    for (let i = 0; i < n; i++) {
      const p = i * 4, q = (i + 1) % n * 4;      // each row: back z0, back z1, tooth z0, tooth z1
      for (const [u, v] of [[0, 1], [1, 3], [3, 2], [2, 0]]) index.push(p + u, p + v, q + v, p + u, q + v, q + u);
    }
    this.z = [z0, z1, z0, z1];
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
    this.run(0);
    this.geometry.computeBoundingSphere();
  }

  run(turn) {                                     // turn: motor pulley angle in degrees, anticlockwise
    const { a, b, ra, rb, phi, beta, straight, arcA, arcB, length, pos } = this;
    const shift = this.start + turn * RAD * ra;
    this.row.forEach(([along, h], i) => {
      let s = (along + shift) % length, c, t, r, extra = 0;
      if (s < 0) s += length;
      if (s < arcA) { c = a; r = ra; t = phi + beta + s / ra; }
      else if ((s -= arcA) < straight) { c = a; r = ra; t = phi - beta; extra = s; }
      else if ((s -= straight) < arcB) { c = b; r = rb; t = phi - beta + s / rb; }
      else { c = b; r = rb; t = phi + beta; extra = s - arcB; }
      const x = Math.cos(t), y = Math.sin(t);
      for (let k = 0; k < 4; k++) {
        const out = r + (1.2 - (k > 1 ? h : 0)) * this.scale;
        pos[i * 12 + k * 3] = c[0] + x * out - y * extra;
        pos[i * 12 + k * 3 + 1] = c[1] + y * out + x * extra;
        pos[i * 12 + k * 3 + 2] = this.z[k];
      }
    });
    this.geometry.attributes.position.needsUpdate = true;
  }
}

// The pivot's roller chain: around the arm's sprocket, past the idler, around the motor sprocket
class Chain {
  constructor(z) {
    // [centre, radius, direction of travel around it]
    const w = [[[-136, 145.65], 53.53, 1], [[-157.13, 45.74], 11, -1], [[-130.06, 22.91], 17.98, 1]];
    const lines = w.map(([c, r, s], i) => {
      const [d, q, e] = w[(i + 1) % 3], x = d[0] - c[0], y = d[1] - c[1];
      const a = Math.atan2(y, x) + Math.PI / 2 - Math.acos((s * r - e * q) / Math.hypot(x, y));
      const n = [Math.sin(a), -Math.cos(a)];
      return { a, from: [c[0] + s * r * n[0], c[1] + s * r * n[1]], to: [d[0] + e * q * n[0], d[1] + e * q * n[1]] };
    });
    this.legs = [];
    w.forEach(([c, r, s], i) => {
      const { a, from, to } = lines[i], at = lines[(i + 2) % 3].a;
      const turn = ((a - at) * s % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      this.legs.push({ len: turn * r, c, r, s, at }, { len: Math.hypot(to[0] - from[0], to[1] - from[1]), from, a });
    });
    this.length = this.legs.reduce((q, l) => q + l.len, 0);
    this.links = Math.round(this.length / 16) * 2;
    this.pitch = this.length / this.links;
    // A roller of the CAD chain sits at this angle on the arm's sprocket
    const first = this.legs[0];
    this.start = ((81.6 * RAD - (first.at - Math.PI / 2)) % (2 * Math.PI)) * first.r;
    // One link as points [along, up, across]: a pair of side plates, and a pin or roller at each end
    const link = (z0, z1, r) => {
      const p = [], f = [], h = this.pitch / 2;
      const tube = (ring, a, b, caps) => {
        const n = ring.length, o = p.length;
        for (const zz of [a, b]) for (const [x, y] of ring) p.push([x, y, zz]);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i); }
        if (caps) for (let i = 1; i < n - 1; i++) f.push(o, o + i + 1, o + i, o + n, o + n + i, o + n + i + 1);
      };
      const arc = (cx, q, from, to, n) => Array.from({ length: n }, (_, i) => { const t = (from + (to - from) * i / (n - 1)) * RAD; return [cx + q * Math.cos(t), q * Math.sin(t)]; });
      const plate = [...arc(h, 3.5, -80, 80, 6), [0, 2.5], ...arc(-h, 3.5, 100, 260, 6), [0, -2.5]];
      tube(plate, z0, z1, true); tube(plate, -z1, -z0, true);
      for (const x of [-h, h]) tube(arc(x, r, 0, 315, 8), -z1 - (r < 2 ? 0.5 : 0), z1 + (r < 2 ? 0.5 : 0), true);
      return { p, f };
    };
    const kinds = [link(2.6, 3.7, 1.3), link(1.5, 2.5, 2.4)], index = [];
    this.pts = [];
    for (let i = 0; i < this.links; i++) {
      const { p, f } = kinds[i % 2], o = this.pts.length;
      p.forEach(q => this.pts.push([i, ...q]));
      f.forEach(q => index.push(o + q));
    }
    this.z = z;
    this.pos = new Float32Array(this.pts.length * 3);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
    this.run(0);
    this.geometry.computeBoundingSphere();
  }

  at(s) {
    s = (s % this.length + this.length) % this.length;
    for (const l of this.legs) {
      if (s < l.len) {
        if (l.from) return [l.from[0] + s * Math.cos(l.a), l.from[1] + s * Math.sin(l.a)];
        const t = l.at + l.s * (s / l.r - Math.PI / 2);
        return [l.c[0] + l.r * Math.cos(t), l.c[1] + l.r * Math.sin(t)];
      }
      s -= l.len;
    }
    return this.at(0);
  }

  run(turn) {                                     // turn: arm angle in degrees, anticlockwise
    const shift = this.start + turn * RAD * 53.53;
    const pins = Array.from({ length: this.links + 1 }, (_, i) => this.at(shift + i * this.pitch));
    this.pts.forEach(([i, u, v, w], k) => {
      const [a, b] = [pins[i], pins[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / d, y = (b[1] - a[1]) / d;
      this.pos[k * 3] = (a[0] + b[0]) / 2 + u * x - v * y;
      this.pos[k * 3 + 1] = (a[1] + b[1]) / 2 + u * y + v * x;
      this.pos[k * 3 + 2] = this.z + w;
    });
    this.geometry.attributes.position.needsUpdate = true;
  }
}

// The tube's strings. Two run from the spool's drums, over the grooves at the front of the boom,
// to the two screw holes in the end effector's bearing plate. Inside, each stage is strung to the
// next: hooked on one stage's V-groove bearing, round the next stage's, then back to the following tail.
const SPOOL_R = 21;          // the spool's drums
const TRAVEL = 505;          // how far the end effector's plate moves at full reach
const LINES = [
  { drum: -162.1, hole: -166.8 },
  { drum: -199.4, hole: -194.8 },
  // hooked on [part, groove, z], round [part, groove, z], tied to [part, point, z]; side: 1 top row, -1 bottom row
  { side: -1, from: ['boom', [86.3, 138.2], -175.9], round: ['x1', [162.3, 170.3], -180.8], to: ['x2', [-48, 116], -180.8] },
  { side: -1, from: ['x1', [162.3, 170.3], -180.8], round: ['x2', [239.5, 202.7], -180.8], to: ['x3', [38, 150], -178.8] },
  { side: 1, from: ['x1', [149.3, 209.1], -180.8], round: ['x2', [230.3, 230.1], -180.8], to: ['x3', [38, 150], -182.8] },
];
const LINE_N = 17, LINE_K = 6;                     // points along each string, sides around it
class Cable {
  constructor() {
    const n = LINE_N, k = LINE_K, index = [];
    LINES.forEach((_, l) => {
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) {
        const a = (l * n + i) * k + j, b = (l * n + i) * k + (j + 1) % k;
        index.push(a, b, b + k, a, b + k, a + k);
      }
    });
    this.pos = new Float32Array(LINES.length * n * k * 3);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(index);
    this.geometry.boundingSphere = new T.Sphere(new T.Vector3(150, 250, -181), 900);
  }

  path(line, m, up) {
    const put = (part, p, z) => V([...p, z]).applyMatrix4(m[part]), pts = [];
    // A point u above and f in front of a centre, measured along the tube
    const off = (c, u, f) => new T.Vector3(c.x + up[0] * u + up[1] * f, c.y + up[1] * u - up[0] * f, c.z);
    if (line.drum) {
      const c = V([-136, 145.65, line.drum]), r = SPOOL_R + 1;
      for (let i = 0; i < LINE_N - 2; i++) {       // round the back of the drum and off the top
        const t = (1 - i / (LINE_N - 3)) * Math.PI;
        pts.push(off(c, Math.cos(t) * r, -Math.sin(t) * r));
      }
      pts.push(put('x3', [265.3, 261.5], line.hole), put('x3', [267.3, 255.5], line.hole));
      return pts;
    }
    const a = put(...line.from), b = put(...line.round), r = 5.5;
    for (let i = 0; i < 8; i++) { const t = (1 - i / 7) * Math.PI; pts.push(off(a, Math.cos(t) * r * line.side, -Math.sin(t) * r)); }
    for (let i = 0; i < 8; i++) { const t = i / 7 * Math.PI; pts.push(off(b, Math.cos(t) * r * line.side, Math.sin(t) * r)); }
    pts.push(put(...line.to));
    return pts;
  }

  run(m, lift) {
    const a = (lift + REST) * RAD, up = [-Math.sin(a), Math.cos(a)];
    let o = 0;
    for (const line of LINES) {
      const pts = this.path(line, m, up);
      pts.forEach((v, i) => {
        const d = (pts[i + 1] || v).clone().sub(pts[i - 1] || v).normalize();
        for (let j = 0; j < LINE_K; j++) {
          const t = j / LINE_K * 2 * Math.PI, s = Math.cos(t) * 1.1;
          this.pos[o++] = v.x - d.y * s; this.pos[o++] = v.y + d.x * s; this.pos[o++] = v.z + Math.sin(t) * 1.1;
        }
      });
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}
const VALLEY = [-176.1, -173.1];               // where the motor pulleys' tooth gaps sit, front and back
const BELT_RATIO = 18.7 / 20.3;                   // wheel turns per motor turn

// The hang card: a stopwatch that runs while the robot pulls itself up
const cog = n => {
  const p = [];
  for (let i = 0; i < n * 4; i++) {
    const a = (i + 0.5) / (n * 4) * 2 * Math.PI, q = i % 4 < 2 ? 10.5 : 7.8;
    p.push(`${(12 + q * Math.cos(a)).toFixed(1)} ${(12 + q * Math.sin(a)).toFixed(1)}`);
  }
  return `<svg class="rv-cog" viewBox="0 0 24 24"><path d="M${p.join('L')}ZM15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0Z" fill-rule="evenodd"/></svg>`;
};
const CARD = `
  <span class="rv-sparks" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--d:${70 + i * 37 % 60}px;--c:var(--${['clay', 'sage', 'sky-dark'][i % 3]})"></i>`).join('')}</span>
  <span class="rv-dial" aria-hidden="true">
    <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35"/><circle class="rv-sweep" cx="40" cy="40" r="35" pathLength="1"/></svg>
    <b>0.0</b><small>sec</small>
  </span>
  <span class="rv-words"><strong>4-second hang</strong><span>Engaging the PTO lets the drive motors power the hang.</span></span>
  <span class="rv-cogs" aria-hidden="true">${cog(10)}${cog(10)}</span>`;

// Rotation about an axis through a point
export function turnAbout(p, axis, deg) {
  return new T.Matrix4().makeRotationAxis(V(axis).normalize(), deg * RAD)
    .premultiply(new T.Matrix4().makeTranslation(V(p))).multiply(new T.Matrix4().makeTranslation(V(p).negate()));
}

// Stretch a unit cylinder between two points
export function span(mesh, a, b) {
  const d = b.clone().sub(a), len = d.length();
  mesh.matrix.compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, len, 1));
  mesh.matrixWorldNeedsUpdate = true;
}

function blend(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const pa = new T.Vector3(), qa = new T.Quaternion(), sc = new T.Vector3(), pb = new T.Vector3(), qb = new T.Quaternion();
  a.decompose(pa, qa, sc); b.decompose(pb, qb, sc);
  return new T.Matrix4().compose(pa.lerp(pb, k), qa.slerp(qb, k), sc);
}

// Shared by every robot. Another robot extends this and overrides views, sunAt, build(),
// props() and pose() (see dugtrio.js).
export class RobotViewer extends HTMLElement {
  get views() { return VIEWS; }
  get sunAt() { return [60, 420, -181]; }      // middle of the shadowed area

  connectedCallback() {
    if (this.stage) return;
    const keys = Object.keys(this.views).filter(k => k !== 'home');
    this.innerHTML = `
      <div class="cad-stage">
        <img class="cad-poster" src="${this.getAttribute('poster')}" alt="CAD render of ${this.getAttribute('label')}">
        <button type="button" class="cad-load btn btn-primary">Load 3D model</button>
        <button type="button" class="rv-back" hidden>&larr; Full robot</button>
        <button type="button" class="rv-replay" hidden>Replay</button>
        <svg class="rv-lines" aria-hidden="true" hidden>
          <defs><marker id="rv-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>
          ${keys.map(k => `<line data-k="${k}" marker-end="url(#rv-tip)"/>`).join('')}
        </svg>
        ${keys.map(k => `<button type="button" class="rv-tag" data-k="${k}" hidden>${this.views[k].label}</button>`).join('')}
        <div class="rv-card" role="status"></div>
        <output class="rv-zoom" aria-live="off"></output>
        <p class="rv-note" hidden></p>
        <p class="cad-hint" aria-live="polite" hidden></p>
      </div>`;
    const $ = s => this.querySelector(s);
    this.stage = $('.cad-stage');
    [this.loadBtn, this.back, this.replay, this.lines, this.hint] = ['.cad-load', '.rv-back', '.rv-replay', '.rv-lines', '.cad-hint'].map($);
    this.card = $('.rv-card');
    this.badge = $('.rv-zoom');
    this.note = $('.rv-note');
    this.view2d = { z: 1, x: 0, y: 0 };
    this.tags = [...this.querySelectorAll('.rv-tag')];
    this.loadBtn.addEventListener('click', () => this.load());
    this.back.addEventListener('click', () => { const k = this.view; this.show('home'); this.tags.find(t => t.dataset.k === k)?.focus({ preventScroll: true }); });
    this.replay.addEventListener('click', () => this.play());
    this.tags.forEach(t => t.addEventListener('click', () => { t.classList.add('is-seen'); this.show(t.dataset.k); this.back.focus({ preventScroll: true }); }));

    if (matchMedia('(pointer: coarse)').matches || navigator.connection?.saveData) return;
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); this.load(); }
    }, { rootMargin: '300px' });
    io.observe(this);
  }

  async load() {
    if (this.loading) return;
    this.loading = this.loadBtn.disabled = true;
    this.loadBtn.textContent = 'Loading…';
    try {
      const gltf = await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).loadAsync(this.getAttribute('src'), e => {
        if (e.total) this.loadBtn.textContent = `Loading ${Math.min(99, Math.round(e.loaded / e.total * 100))}%`;
      });
      this.start(gltf.scene);
    } catch (err) {
      console.warn('CAD model failed to load:', err);
      this.loading = this.loadBtn.disabled = false;
      this.loadBtn.textContent = 'Couldn’t load. Try again';
    }
  }

  start(model) {
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.toneMapping = T.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const scene = this.scene = new T.Scene();
    scene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.42;
    // Key light over the left shoulder, so top, front and side each read as a different
    // shade; it casts the shadows. A weak cool light lifts the far side.
    const sun = new T.DirectionalLight(0xfff4e2, 3.4), fill = new T.DirectionalLight(0xcfe2ff, 0.55);
    sun.target.position.set(...this.sunAt);
    sun.position.set(-480, 1030, 701).add(sun.target.position);
    fill.position.set(4, 1, 1);
    sun.castShadow = true;
    const res = matchMedia('(max-width: 700px)').matches ? 1024 : 2048;
    sun.shadow.mapSize.set(res, res);
    Object.assign(sun.shadow.camera, { left: -640, right: 640, top: 640, bottom: -640, near: 300, far: 2400 });
    sun.shadow.normalBias = 1.2;
    sun.shadow.radius = 2.5;
    scene.add(sun, sun.target, fill);

    // Wrap every rigid group so it can be moved without touching its own transform
    this.parts = {};
    const back = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };   // sits surfaces just behind their outlines
    const veil = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, ...back });
    // Solid materials normally ignore opacity, and switching them over rebuilds the shader,
    // which stutters. Reading opacity always lets a part fade at any time.
    const fadeable = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);');
    };
    const veils = {};
    for (const node of [...model.children, ...this.build()]) {
      const g = this.parts[node.name] = new T.Group();
      g.matrixAutoUpdate = false;
      g.add(node);
      g.userData.mats = [];
      const meshes = [];
      node.traverse(o => {
        if (o.isLineSegments && o.material.name === 'glint') {
          // Bright gear edges. Drawn with the solids, so they still show through a clear cover
          o.material = new T.LineBasicMaterial({ color: 0x0a1626 });
          (this.glints ||= []).push(o.material);
          (g.userData.glints ||= []).push(o);
          return;
        }
        if (o.isLineSegments) {                    // part outlines
          o.material = new T.LineBasicMaterial({ color: 0x0a1626, transparent: true, opacity: 0.42, depthWrite: false });
          o.material.userData.full = 0.42;
          o.renderOrder = 3;
          g.userData.mats.push(o.material);
          return;
        }
        if (!o.isMesh) return;
        const clear = o.material.opacity < 1;      // polycarbonate
        o.material = o.material.clone();
        o.material.userData.full = o.material.opacity;
        // Clear sheets show only the face toward the camera; with both, the two trade places and flash
        o.material.side = clear ? T.FrontSide : T.DoubleSide;
        o.material.forceSinglePass = true;
        Object.assign(o.material, back, { onBeforeCompile: fadeable });
        o.receiveShadow = !clear;
        o.castShadow = !clear && !o.userData.noShadow;
        if (clear) {
          o.material.depthWrite = false;
          o.renderOrder = 4;
          g.userData.mats.push(o.material);
          return;
        }
        // Touching parts often share a face in CAD, and the two would flash through each other.
        // Rank the materials in depth, a hair apart, so the same one always wins
        o.userData.rank = Math.max(0, ['metal', 'gear', 'plate', 'other', 'black', 'print'].indexOf(o.material.name.split('+')[0])) * 70;
        o.material.polygonOffsetUnits += o.userData.rank;
        g.userData.mats.push(o.material);
        meshes.push(o);
      });
      // While a part is see-through, this invisible copy claims the depth buffer
      // first, so only the nearest surface shows. Without it the draw order, and
      // so the picture, changes with the viewing angle and the part flashes.
      g.userData.veil = meshes.map(o => {
        const m = new o.constructor(o.geometry, veils[o.userData.rank] ||= Object.assign(veil.clone(), { polygonOffsetUnits: veil.polygonOffsetUnits + o.userData.rank }));
        m.renderOrder = 1;
        m.visible = false;
        o.add(m);
        return m;
      });
      g.userData.meshes = meshes;
      g.userData.box = new T.Box3().setFromObject(node);
      g.userData.fade = 1;
      scene.add(g);
    }

    this.props(scene);
    this.camera = new T.PerspectiveCamera(30, 1, 100, 8000);
    const c = this.controls = new T.OrbitControls(this.camera, r.domElement);
    c.enablePan = c.enableZoom = false;
    c.enableDamping = !calm;
    r.domElement.style.touchAction = 'pan-y';
    this.zoomControls();
    c.addEventListener('change', () => { this.dirty = true; });
    c.addEventListener('start', () => { this.fly = null; this.turned = true; });

    r.domElement.setAttribute('role', 'img');
    r.domElement.setAttribute('aria-label', `Interactive 3D model of ${this.getAttribute('label')}`);
    this.stage.prepend(r.domElement);
    this.classList.add('is-live');
    this.loadBtn.hidden = true;
    this.state = { ...REST_POSE };
    this.swing = 0;
    this.view = 'home';
    this.camera.position.copy(V(this.views.home.cam));
    c.target.copy(V(this.views.home.at));
    this.pose();
    r.compile(scene, this.camera);
    this.show('home', true);

    new ResizeObserver(() => this.fit()).observe(this.stage);
    this.fit();
    let visible = true, last = performance.now();
    new IntersectionObserver(es => { visible = es.at(-1).isIntersecting; }).observe(this.stage);
    r.setAnimationLoop(now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      this.tick(dt);
      c.update();
      if (!this.dirty) return;
      this.dirty = false;
      r.render(scene, this.camera);
      this.placeTags();
    });
  }

  // Moving parts that are built here rather than loaded
  build() {
    const rubber = new T.MeshStandardMaterial({ color: 0x17181a, roughness: 0.85, flatShading: true });
    const loops = new T.Group();
    loops.name = 'belts';
    this.belts = [[-10, -4], [-356, -350]].flatMap(([z0, z1]) => [
      new Belt([59.9, 25.3], [142.5, 42], z0, z1, VALLEY[0]), new Belt([15.9, 25.3], [-145.5, 42], z0, z1, VALLEY[1]),
    ]);
    this.belts.forEach(b => loops.add(new T.Mesh(b.geometry, rubber)));
    const extra = (name, geometry, mat) => { const m = new T.Mesh(geometry, mat); m.name = name; m.frustumCulled = false; return m; };
    this.armBelt = new Belt([-24.85, 52.75], [-136, 145.65], -51, -42.6, 0, 13, 18.5, 3);
    this.chain = new Chain(-224.26);
    this.cable = new Cable();
    const steel = new T.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.55, roughness: 0.4, flatShading: true });
    const twine = new T.MeshStandardMaterial({ color: 0xc2562d, roughness: 0.8, flatShading: true });
    return [loops, extra('armbelt', this.armBelt.geometry, rubber), extra('chain', this.chain.geometry, steel), extra('cable', this.cable.geometry, twine)];
  }

  /* --- Choosing a subsystem --- */
  show(k, instant) {
    const v = this.views[k];
    this.view = k;
    this.rate = 0;
    this.clock(null);
    this.turned = false;
    const home = k === 'home';
    this.back.hidden = home;
    this.replay.hidden = true;
    this.lines.toggleAttribute('hidden', !home);
    this.tags.forEach(t => { t.hidden = !home; });
    this.hint.hidden = false;
    this.hint.textContent = home ? `Pick a subsystem, drag to rotate, ${ZOOM} to zoom` : `${v.label}. Drag to rotate, ${ZOOM} to zoom`;
    this.note.hidden = !v.note;
    this.note.textContent = v.note || '';
    if (home || !this.held) this.resetZoom();
    this.wide = this.stage.clientWidth / this.stage.clientHeight;
    const at = V(v.at), pull = this.wide < 1.3 ? 1.3 / this.wide : 1;    // stand further back on tall screens
    this.fly = { cam: at.clone().add(V(v.cam).sub(at).multiplyScalar(pull)), at };
    if (instant || calm) this.jump();
    this.dirty = true;
    if (home) this.anim = { t: 0, end: calm ? 0 : 0.9, from: { ...this.state }, home: true };
    else this.play();
  }

  // The hang card, `t` seconds into the pull; null puts it away
  clock(t) {
    const c = this.card;
    if (t === null) { if (c.innerHTML) { c.innerHTML = ''; c.className = 'rv-card'; } return; }
    if (!c.innerHTML) { c.innerHTML = CARD; c.classList.add('is-up'); }
    if (c.classList.contains('is-done')) return;
    const s = Math.min(4, t);
    c.querySelector('b').textContent = s.toFixed(1);
    c.style.setProperty('--sweep', 1 - s / 4);
    if (s === 4) c.classList.add('is-done');
  }

  jump() {
    this.camera.position.copy(this.fly.cam);
    this.controls.target.copy(this.fly.at);
    this.fly = null;
  }

  play() {
    const { steps, end = Math.max(0, ...steps.map(s => s[4])) } = this.views[this.view];
    this.spin = this.rate = this.swing = 0;
    this.clock(null);
    this.replay.hidden = true;
    // Ease from wherever the robot is now into the starting pose, then run
    this.anim = { t: calm ? end : -LEAD, end, steps, from: { ...this.state } };
  }

  tick(dt) {
    if (this.view === 'hang' && this.anim && this.anim.t > 0) dt *= pace(this.anim.t);
    // A light zoom eases back to 100% while an animation plays, once the visitor stops pinching
    const z = this.view2d;
    if (this.anim && z.z !== 1 && !this.held && !this.zooming) {
      const old = 1 - 1 / z.z, next = 1 + (z.z - 1) * (calm ? 0 : Math.exp(-dt * 6));
      z.z = Math.abs(next - 1) < 0.002 ? 1 : next;
      const f = (1 - 1 / z.z) / old;
      z.x *= f; z.y *= f;
      this.applyZoom();
    }
    // Camera glides, then hands over to the drag controls
    if (this.fly && !this.held) {
      const k = 1 - Math.exp(-dt * 4.5);
      this.camera.position.lerp(this.fly.cam, k);
      this.controls.target.lerp(this.fly.at, k);
      if (this.camera.position.distanceTo(this.fly.cam) < 1) this.fly = null;
      this.dirty = true;
    }
    // Everything outside the chosen subsystem drops to 25%
    const view = this.views[this.view], now = this.anim ? this.anim.t : 1e9;
    const shown = (view.reveal || []).filter(q => now >= q[0]).map(q => q[1]);
    const keep = shown.includes('all') ? null : view.parts && [...view.parts, ...shown.flat()];
    for (const [name, g] of Object.entries(this.parts)) {
      const c = view.clear?.[name];                  // [from, until, opacity, outline?]: a cover that turns see-through
      const goal = c && now >= c[0] && now < c[1] ? c[2] : !keep || keep.includes(name) ? 1 : now < view.closeUp ? 0 : 0.25, u = g.userData;
      if (u.fade === goal) continue;
      const step = calm ? 1 : dt * 2.2;
      u.fade = u.fade < goal ? Math.min(goal, u.fade + step) : Math.max(goal, u.fade - step);
      const ghost = u.fade < 1;
      for (const m of u.mats) {
        const full = m.userData.full;
        if (full === 1 && m.transparent !== ghost) { m.transparent = ghost; m.depthWrite = !ghost; }
        m.opacity = c && goal && c[3] !== false && full < 1 ? Math.max(full * u.fade, 0.36) : full * u.fade * (m.isLineBasicMaterial ? u.fade : 1);   // clear covers keep their outline; on ghosts, tiny outlines shimmer
      }
      u.meshes.forEach(o => { o.renderOrder = ghost ? 2 : 0; o.castShadow = u.fade > 0.6 && !o.userData.noShadow; });   // solids, then veils, then ghosts
      u.veil.forEach(o => { o.visible = ghost && !c; });      // a clear cover must not hide what is behind it
      u.glints?.forEach(o => { o.visible = !ghost; });
      g.children[0].visible = u.fade > 0;
      this.dirty = true;
    }
    // The bars fade in once the slides are above them
    const mat = this.propMats?.[0], want = now >= view.barsAt ? 1 : 0;
    if (mat && mat.opacity !== want) {
      const o = calm ? want : mat.opacity + Math.sign(want - mat.opacity) * Math.min(dt * 2.5, Math.abs(want - mat.opacity));
      for (const p of this.propMats) { p.opacity = o; p.transparent = o < 1; p.needsUpdate = true; }
      this.bars.visible = o > 0;
      this.dirty = true;
    }
    this.frame(dt);
    const a = this.anim;
    const { spinFrom, spinTo = Infinity } = view;
    const driven = now >= spinFrom && (!a || now < spinTo) && !(spinTo < Infinity && !a);
    this.rate = calm ? 0 : driven ? Math.min(1, this.rate + dt * 0.8) : Math.max(0, this.rate - dt * 0.9);
    if (this.rate) this.spin += this.rate * (view.speed || 200) * dt;
    const swaying = !calm && this.state.pull > 0 && this.view === 'hang';
    if (swaying && !a) this.swing += dt;
    if (!a && (this.rate || swaying)) this.pose();
    if (now >= view.cardAt) this.clock(now - view.cardAt);
    if (!a) return;
    a.t = Math.min(a.end, a.t + dt);
    if (a.home) {
      const k = a.end ? ease(a.t / a.end) : 1;
      for (const p in REST_POSE) this.state[p] = a.from[p] * (1 - k);
    } else if (a.t < 0) {
      const k = ease(1 + a.t / LEAD), start = { ...REST_POSE };
      for (const [p, from] of [...a.steps].reverse()) start[p] = from;
      for (const p in start) this.state[p] = a.from[p] + (start[p] - a.from[p]) * k;
    } else {
      if (this.view === 'hang') this.swing = Math.max(0, a.t - PULL_AT);
      Object.assign(this.state, REST_POSE);
      const seen = new Set();
      for (const [p, from, to, t0, t1, curve = ease] of a.steps) {
        if (seen.has(p) && a.t < t0) continue;      // a later move of the same part waits its turn
        seen.add(p);
        this.state[p] = from + (to - from) * curve(Math.min(1, Math.max(0, (a.t - t0) / (t1 - t0))));
      }
    }
    this.pose();
    if (a.t >= a.end) {
      this.anim = null;
      this.replay.hidden = a.home || !a.end;
    }
  }

  /* --- Zoom: magnifies the picture around the cursor, on top of whatever the
     camera is doing. Scroll, or pinch on a trackpad or touchscreen --- */
  zoomControls() {
    const stage = this.stage, opts = { passive: false };
    let wheeled = -1e9, paged = -1e9, zooms = false;
    addEventListener('scroll', () => { paged = performance.now(); }, { passive: true });
    stage.addEventListener('wheel', e => {
      const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1), now = performance.now();
      if (e.ctrlKey || e.metaKey) {               // browsers report a trackpad pinch as Ctrl + scroll
        e.preventDefault();
        this.zoomBy(Math.exp(-Math.max(-60, Math.min(60, px)) * 0.008), e.clientX, e.clientY);
        return;
      }
      // One continuous scroll does one thing: a page scroll that drifts over the model stays a page
      // scroll, and zooming out stops at 100%. Scrolling down at 100% moves on down the page.
      const fresh = now - wheeled > 220;
      wheeled = now;
      if (fresh) zooms = now - paged > 220 && (px < 0 || this.view2d.z > 1);
      if (!zooms) return;
      e.preventDefault();
      const k = Math.exp(-Math.max(-100, Math.min(100, px)) * 0.0035);
      if (k > 1 || this.view2d.z > 1) this.zoomBy(Math.max(k, Math.min(1, 1 / this.view2d.z)), e.clientX, e.clientY);
    }, opts);
    // Safari's trackpad pinch
    let scale = 1;
    stage.addEventListener('gesturestart', e => { e.preventDefault(); scale = 1; }, opts);
    stage.addEventListener('gesturechange', e => {
      e.preventDefault();
      if (this.touching) return;
      this.zoomBy(e.scale / scale, e.clientX, e.clientY);
      scale = e.scale;
    }, opts);
    // Two fingers on a touchscreen
    let gap = 0;
    const spread = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    stage.addEventListener('touchstart', e => {
      this.touching = true;
      if (e.touches.length !== 2) return;
      e.preventDefault();
      gap = spread(e.touches);
      this.controls.enabled = false;
    }, opts);
    stage.addEventListener('touchmove', e => {
      if (e.touches.length !== 2 || !gap) return;
      e.preventDefault();
      const [a, b] = e.touches, now = spread(e.touches);
      this.zoomBy(now / gap, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      gap = now;
    }, opts);
    for (const end of ['touchend', 'touchcancel']) stage.addEventListener(end, e => {
      if (e.touches.length < 2) gap = 0;
      if (!e.touches.length) { this.touching = false; this.controls.enabled = true; }
    });
  }

  zoomBy(k, clientX, clientY) {
    const v = this.view2d, box = this.stage.getBoundingClientRect(), old = v.z;
    const u = (clientX - box.left) / box.width, w = (clientY - box.top) / box.height;
    v.z = Math.min(8, Math.max(0.5, old * k));
    if (Math.abs(v.z - 1) < 0.004) v.z = 1;
    // Keep the point under the cursor where it is; stay inside the full picture
    const span = 1 / v.z, hold = (o, f) => span >= 1 ? (1 - span) / 2 : Math.min(1 - span, Math.max(0, o + f / old - f * span));
    v.x = hold(v.x, u);
    v.y = hold(v.y, w);
    this.applyZoom();
    this.badge.textContent = `${Math.round(v.z * 100)}%`;
    this.badge.classList.add('is-on');
    this.zooming = true;
    clearTimeout(this.badgeTimer);
    this.badgeTimer = setTimeout(() => { this.zooming = false; this.badge.classList.remove('is-on'); }, 1000);
  }

  get held() { return this.view2d.z > HOLD; }

  resetZoom() {
    this.zooming = false;
    clearTimeout(this.badgeTimer);
    this.view2d = { z: 1, x: 0, y: 0 };
    this.badge.classList.remove('is-on');
    this.applyZoom();
  }

  applyZoom() {
    const { z, x, y } = this.view2d, w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (z === 1) { this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
    else this.camera.setViewOffset(w, h, x * w, y * h, w / z, h / z);
    this.dirty = true;
  }

  /* --- Following camera: keeps the chosen parts filling the frame as they move,
     from whichever side the visitor has turned to --- */
  frame(dt, snap) {
    const v = this.views[this.view];
    if (!v.follow || this.held) return;
    this.fly = null;
    const cam = this.camera, at = this.controls.target;
    const dir = cam.position.clone().sub(at);
    let dist = dir.length();
    dir.normalize();
    const t = this.anim ? this.anim.t : 1e9;
    const [, parts, from, speed = 6] = v.focus.findLast(f => t >= f[0]);
    const k = snap ? 1 : 1 - Math.exp(-dt * speed);
    if (!this.turned) dir.lerp((from ? V(from) : V(v.cam).sub(V(v.at))).normalize(), k).normalize();
    const right = new T.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = new T.Vector3();
    for (const name of parts === 'all' ? [...Object.keys(this.parts), 'bars'] : parts || v.parts) {
      const g = name === 'bars' ? this.bars : this.parts[name];
      if (!g) continue;
      const b = g.userData.box;
      for (let i = 0; i < 8; i++) {
        p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(g.matrix);
        [p.dot(right), p.dot(up), p.dot(dir)].forEach((q, n) => { lo[n] = Math.min(lo[n], q); hi[n] = Math.max(hi[n], q); });
      }
    }
    const mid = lo.map((q, n) => (q + hi[n]) / 2), tan = Math.tan(cam.fov / 2 * RAD);
    const goal = right.multiplyScalar(mid[0]).add(up.multiplyScalar(mid[1])).addScaledVector(dir, mid[2]);
    const want = Math.max((hi[1] - lo[1]) / 2 / tan, (hi[0] - lo[0]) / 2 / tan / cam.aspect) * 1.12 + (hi[2] - lo[2]) / 4;
    if (!snap && Math.abs(want - dist) < 0.5 && goal.distanceTo(at) < 0.5) return;
    dist += (want - dist) * k;
    at.lerp(goal, k);
    cam.position.copy(at).addScaledVector(dir, dist);
    this.dirty = true;
  }

  /* --- Forward kinematics --- */
  solve(s) {
    const turn = this.spin || 0, pto = s.pto === 1 ? turn : 0, arm = RAISED * (1 - s.pto), [horn, link] = linkage(arm);
    // The arm's chain has 42 teeth against the motor's 14. The spool turns with the arm, plus
    // whatever winds in enough string; a 40:28 belt and 24, 36 and 30 tooth gears drive it.
    const spool = s.lift - s.reach * TRAVEL / SPOOL_R / RAD, out40 = spool * 40 / 28, gear = -out40 * 24 / 36;
    const amount = {
      spool, bxOut: out40, bxA: gear, bxB: gear, bxIdle: -gear * 36 / 30, pvMotor: s.lift * 3,
      boom: s.lift, x1: s.reach, x2: s.reach, x3: s.reach,
      j1: s.yaw, j2: s.bend, j3: s.wrist, j4: s.roll,
      jawA: (s.claw - 1) * SHUT, jawB: (1 - s.claw) * SHUT,   // the CAD shows it open
      stickL: s.clap * CLAP[0], stickR: -s.clap * CLAP[1],
      sLA: s.slides, sLB: s.slides, sLC: s.slides, sLD: s.slides,
      sRA: s.slides, sRB: s.slides, sRC: s.slides, sRD: s.slides,
      // The CAD leaves the latches turned away; at 0 they sit on the slide hooks
      latchL: 166 - s.latch * LATCH, latchR: -97 + s.latch * LATCH,
      wFL: -turn * BELT_RATIO, wFR: -turn * BELT_RATIO, wBL: -turn * BELT_RATIO, wBR: -turn * BELT_RATIO, mFL: -turn, mFR: -turn, mBL: -turn, mBR: -turn,
    };
    for (const k of ['L', 'R']) {
      amount['pArm' + k] = arm;
      amount['pGear' + k] = arm * 48 / 40 + pto * 36 / 40;       // tooth counts from the CAD
      amount['pSpool' + k] = -pto * 36 / 48;
      amount['pEnc' + k] = pto * 36 / 38;
      amount['pHorn' + k] = horn;
      amount['pBeam' + k] = link;
    }
    const out = {};
    for (const [name, [parent, a, b]] of Object.entries(JOINTS)) {
      const m = new T.Matrix4();
      if (typeof b === 'number') m.makeTranslation(V(a).multiplyScalar(b * amount[name]));
      else m.copy(turnAbout(a, b, amount[name]));
      out[name] = parent ? m.premultiply(out[parent]) : m;
    }
    return out;
  }

  pose() {
    const s = this.state, m = this.solve(s);
    const { g0, hung, bar } = this.fixed ||= this.fixtures();
    // Pulled up on the string, then swinging a little for as long as it hangs
    const [x, y, tilt] = pulled(this.swing).map(v => v * s.pull);
    const sway = calm ? 0 : s.pull * 2.2 * (1 - Math.exp(-this.swing / 5)) * Math.sin(this.swing * 2.85);
    const body = turnAbout(bar, [0, 0, 1], sway)
      .multiply(new T.Matrix4().makeTranslation(x, y, 0)).multiply(turnAbout([0, 0, 0], [0, 0, 1], tilt / 10));
    if (this.wound !== s.lift + s.reach * 1000) {
      this.wound = s.lift + s.reach * 1000;
      this.chain.run(s.lift);
      this.armBelt.run((s.lift - s.reach * TRAVEL / SPOOL_R / RAD) * 40 / 28);
      this.cable.run(m, s.lift);
    }
    for (const name in m) m[name].premultiply(body);
    // Hooks sit on their arms, then ride in the claw, then stay behind on the bar
    // Once let go, the hooks swing round to point down their strings
    const rest = V(HOLE.L).applyMatrix4(g0.stickL.clone().invert()).applyMatrix4(hung.L);
    const pull = V(STRING(0)[0]).applyMatrix4(body);
    const plumb = s.plumb * (Math.atan2(pull.y - bar[1], pull.x - bar[0]) - Math.atan2(rest.y - bar[1], rest.x - bar[0])) / RAD;
    for (const side of ['L', 'R']) {
      const stick = m['stick' + side];
      const claw = m.j4.clone().multiply(g0.j4.clone().invert()).multiply(g0['stick' + side]);
      const left = turnAbout(bar, [0, 0, 1], plumb).multiply(hung[side]);
      m['hook' + side] = blend(blend(stick, claw, s.grab), left, s.bar);
    }
    this.string(m, body);
    if (this.ran !== this.spin) { this.ran = this.spin; this.belts.forEach(b => b.run(-this.spin)); }
    for (const [name, g] of Object.entries(this.parts)) {
      g.matrix.copy(m[name] || body);
      g.matrixWorldNeedsUpdate = true;
    }
    this.dirty = true;
  }

  // Poses that never change: the grab itself, and the hooks once hung on the bar
  fixtures() {
    const g0 = this.solve({ ...REST_POSE, ...GRASP }), end = this.solve({ ...REST_POSE, ...ONBAR });
    const carry = end.j4.clone().multiply(g0.j4.clone().invert());
    const hung = { L: carry.clone().multiply(g0.stickL), R: carry.clone().multiply(g0.stickR) };
    return { g0, hung, bar: V(MOUTH).applyMatrix4(carry).toArray() };
  }

  /* --- The two hang bars and the strings, which are not in the CAD --- */
  props(scene) {
    const group = this.bars = new T.Group();
    const metal = new T.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 0.5, roughness: 0.45, transparent: true, opacity: 0 });
    const cord = new T.MeshStandardMaterial({ color: 0xc2562d, roughness: 0.8, transparent: true, opacity: 0 });
    this.propMats = [metal, cord];
    const rod = (a, b, r, mat) => {
      const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 20), mat);
      m.matrixAutoUpdate = false;
      m.castShadow = m.receiveShadow = true;
      span(m, new T.Vector3(...a), new T.Vector3(...b));
      group.add(m);
      return m;
    };
    const [hx, hy] = (this.fixed ||= this.fixtures()).bar;
    const lx = SEAT[0] + RAIL[0] * 340 * PULLED, ly = SEAT[1] + RAIL[1] * 340 * PULLED;
    for (const [x, y] of [[lx, ly], [hx, hy]]) rod([x, y, -521], [x, y, 110], 12.7, metal);
    rod([hx, -9, -521], [hx, hy + 12, -521], 16, metal);     // far post only: a near one would hide the robot
    this.cords = { L: [], R: [] };
    for (const side of ['L', 'R']) for (let i = 0; i < 3; i++) this.cords[side].push(rod([0, 0, 0], [0, 1, 0], 2.2, cord));
    group.visible = false;
    group.userData.box = new T.Box3(new T.Vector3(lx - 13, -9, -521), new T.Vector3(hx + 13, hy + 13, 110));
    scene.add(group);
  }

  string(m, body) {
    if (!this.cords) return;
    const { g0 } = this.fixed;
    for (const [side, z] of [['L', -29.6], ['R', -331.9]]) {
      const tie = V(HOLE[side]).applyMatrix4(g0['stick' + side].clone().invert()).applyMatrix4(m['hook' + side]);
      const pts = [tie, ...STRING(z).map(p => V(p).applyMatrix4(body))];
      this.cords[side].forEach((c, i) => span(c, pts[i], pts[i + 1]));
    }
  }

  /* --- Callouts --- */
  placeTags() {
    if (this.view !== 'home') return;
    const { clientWidth: w, clientHeight: h } = this.stage;
    const f = Math.min(1, w / 760);
    for (const t of this.tags) {
      const v = this.views[t.dataset.k];
      const p = V(v.anchor).applyMatrix4(this.parts[v.on].matrix).project(this.camera);
      const x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h;
      const hw = t.offsetWidth / 2, hh = t.offsetHeight / 2;
      const off = (f < 0.7 && v.small) || v.tag;
      const tx = Math.min(w - hw - 8, Math.max(hw + 8, x + off[0] * f)), ty = Math.min(h - hh - 34, Math.max(hh + 8, y + off[1] * f));
      t.style.transform = `translate(${tx - hw}px, ${ty - hh}px)`;
      const l = this.lines.querySelector(`[data-k="${t.dataset.k}"]`);
      l.setAttribute('x1', tx); l.setAttribute('y1', ty); l.setAttribute('x2', x); l.setAttribute('y2', y);
    }
  }

  fit() {
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyZoom();
    this.dirty = true;
  }
}
customElements.define('robot-viewer', RobotViewer);
