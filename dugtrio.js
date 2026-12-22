/* ================================================================
   dugtrio.js — <dugtrio-viewer>, Dugtrio's CAD model.

   models/dugtrio.glb holds one node per subsystem, in the robot's own
   coordinates (millimetres, Y up). Everything else, from shading to
   zoom, comes from robot.js.
================================================================ */
import { RobotViewer } from './robot.js';

const VIEWS = {
  home: { cam: [-735, 690, 1175], at: [45, 128, 170] },
  turret: {
    label: 'Turret & Shooters', parts: ['turret', 'shooter'], cam: [-460, 700, 980], at: [45, 190, 170], steps: [],
    on: 'shooter', anchor: [45, 350, 200], tag: [170, -90], small: [40, -110],
  },
  intake: {
    label: 'Intake & Transfer', parts: ['intake', 'transfer'], cam: [-520, 600, 1050], at: [45, 90, 190], steps: [],
    on: 'intake', anchor: [150, 62, 396], tag: [190, 70], small: [70, 165],
  },
  drive: {
    label: 'Drivetrain', parts: ['wheels'], cam: [-560, 560, 980], at: [45, 60, 130], steps: [],
    on: 'wheels', anchor: [-172, -40, 100], tag: [-120, 120], small: [-130, 100],
  },
  tilt: {
    label: 'Endgame Tilt', parts: ['tilt'], cam: [-420, 480, 860], at: [70, 20, 150], steps: [],
    on: 'tilt', anchor: [30, -50, 170], tag: [-330, -30], small: [-65, 345],
  },
};

class DugtrioViewer extends RobotViewer {
  get views() { return VIEWS; }
  get sunAt() { return [45, 150, 170]; }
  build() { return []; }
  props() {}
  pose() { this.dirty = true; }                // nothing moves yet
}
customElements.define('dugtrio-viewer', DugtrioViewer);
