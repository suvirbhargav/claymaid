// The clay models. Each stands on the floor at y = 0, faces +z and is at most about 1.9 wide and 1.7 high.
import * as THREE from 'three';
import { sd, op, piece, eye } from '../vendor/claymation/claykit.js';
import { logo } from '../vendor/claymation/claytext.js';

export const INK = 0x43283a;
const CREAM = 0xfff6e6, RED = 0xe23d3d, GREY = 0x8a8294, DARK = 0x3a3444, SKY = 0xbfe6f5, ORANGE = 0xf08a35;
const BODIES = [0x5fc24a, 0x9a6fd0, 0xf0705a, 0x2fa7a0, 0xe86a9a, 0x4f86dc];

const P = (f, b, color, o = {}) => piece(f, b, color, { floor: -9, detail: 44, lumps: 0.6, ...o });
const box = (hx, hy, hz, r, c, o) => P(sd.box(0, 0, 0, hx, hy, hz, r), [-hx - 0.1, -hy - 0.1, -hz - 0.1, hx + 0.1, hy + 0.1, hz + 0.1], c, o);
const cyl = (R, h, c, o) => P(sd.cylinder(0, 0, 0, R, h, Math.min(0.05, h * 0.6)), [-R - 0.1, -h - 0.1, -R - 0.1, R + 0.1, h + 0.1, R + 0.1], c, o);
const ball = (r, c, o) => P(sd.sphere(0, 0, 0, r), [-r - 0.1, -r - 0.1, -r - 0.1, r + 0.1, r + 0.1, r + 0.1], c, o);
const rod = (a, b, r, c, o) => P(sd.capsule(a, b, r), [0, 1, 2].map((i) => Math.min(a[i], b[i]) - r - 0.08).concat([0, 1, 2].map((i) => Math.max(a[i], b[i]) + r + 0.08)), c, o);
const disc = (R, h, c, o) => { const m = cyl(R, h, c, o); m.rotation.x = Math.PI / 2; return m; };

const parts = (...list) => { const g = new THREE.Group(); for (const [m, x = 0, y = 0, z = 0] of list) { m.position.set(x, y, z); g.add(m); } return g; };
const eyes = (g, r, dx, y, z) => { for (const s of [-1, 1]) { const e = eye(r, { pupilSize: 0.56 }); e.position.set(s * dx, y, z); e.rotation.x = 0.12; e.name = 'eye'; g.add(e); } return g; };
const smile = (w = 0.3) => P(op.carve(0.02, sd.ellipsoid(0, 0, 0, w, w * 0.9, 0.1), sd.box(0, 0.4, 0, 0.6, 0.4, 0.4, 0.02)), [-w - 0.1, -w - 0.1, -0.2, w + 0.1, 0.1, 0.2], 0x5a1420, { lumps: 0.3 });
const envelope = (c = 0xffffff) => parts([box(0.26, 0.17, 0.045, 0.03, c, { lumps: 0.3 })], [rod([-0.2, 0.11, 0], [0, -0.02, 0], 0.02, INK, { lumps: 0 }), 0, 0, 0.05], [rod([0, -0.02, 0], [0.2, 0.11, 0], 0.02, INK, { lumps: 0 }), 0, 0, 0.05]);

const MAKE = {
  service: (i) => eyes(parts([P(op.blend(0.1, sd.ellipsoid(0, 0, 0, 0.78, 0.74, 0.62), sd.capsule([0, 0.66, 0], [-0.09, 0.88, 0], 0.08, 0.055)), [-0.9, -0.85, -0.75, 0.9, 1.05, 0.75], BODIES[i % BODIES.length]), 0, 0.74], [smile(), 0, 0.68, 0.59]), 0.225, 0.26, 0.98, 0.52),
  person: (i) => eyes(parts([P(sd.capsule([0, 0.35, 0], [0, 0.62, 0], 0.42, 0.3), [-0.55, -0.15, -0.55, 0.55, 1.05, 0.55], BODIES[(i + 3) % BODIES.length]), 0, 0.06], [ball(0.38, 0xe9b48a), 0, 1.25],
    [P(op.carve(0.03, sd.sphere(0, 0, 0, 0.42), sd.box(0, -0.35, 0.25, 0.6, 0.42, 0.42, 0.05)), [-0.5, -0.5, -0.5, 0.5, 0.5, 0.5], 0x5b3420), 0, 1.3, -0.03], [smile(0.13), 0, 1.13, 0.35]), 0.09, 0.15, 1.27, 0.32),
  screen: () => parts([box(0.95, 0.6, 0.09, 0.08, DARK), 0, 0.98], [box(0.84, 0.49, 0.03, 0.03, CREAM, { lumps: 0.2 }), 0, 0.98, 0.09], [box(0.12, 0.18, 0.08, 0.05, DARK), 0, 0.24, -0.02], [box(0.42, 0.05, 0.27, 0.04, DARK), 0, 0.05],
    [box(0.72, 0.07, 0.03, 0.03, RED, { lumps: 0.2 }), 0, 1.33, 0.13], [box(0.27, 0.22, 0.03, 0.03, SKY, { lumps: 0.2 }), -0.44, 0.92, 0.13], [box(0.36, 0.045, 0.03, 0.02, GREY, { lumps: 0.2 }), 0.33, 1.05, 0.13], [box(0.36, 0.045, 0.03, 0.02, GREY, { lumps: 0.2 }), 0.33, 0.9, 0.13], [box(0.2, 0.07, 0.03, 0.03, ORANGE, { lumps: 0.2 }), 0.2, 0.7, 0.13]),
  queue: () => { const g = parts([box(1.0, 0.1, 0.36, 0.09, 0x5b5563), 0, 0.5]); for (const x of [-0.8, 0, 0.8]) g.add(...parts([box(0.08, 0.2, 0.28, 0.05, GREY), x, 0.22]).children); for (let k = 0; k < 7; k++) g.add(...parts([box(0.03, 0.02, 0.3, 0.015, 0x9a92a6, { lumps: 0.2, detail: 30 }), -0.84 + k * 0.28, 0.61]).children); for (const x of [-0.45, 0.4]) { const e = envelope(x < 0 ? 0xffffff : 0xffd9a8); e.position.set(x, 0.83, 0); e.rotation.x = -0.2; g.add(e); } return g; },
  database: () => parts(...[0x2f6fc4, 0x3f86dc, 0x5aa2ee].map((c, k) => [cyl(0.7, 0.2, c), 0, 0.22 + k * 0.43])),
  cache: () => { const b = logo('M13 2 4 14h6l-1 8 9-12h-6z', 0xffd23a, { size: 1.0 }); b.position.set(0, 0.42, 0.05); const g = parts([cyl(0.7, 0.2, 0xd9553b), 0, 0.22]); g.add(b); return g; },
  mailbox: () => { const e = envelope(); e.scale.setScalar(1.35); const g = parts([box(0.09, 0.3, 0.09, 0.04, 0x8a5a3a), 0, 0.3], [P(op.blend(0.05, sd.box(0, 0, 0, 0.62, 0.3, 0.4, 0.1), sd.ellipsoid(0, 0.22, 0, 0.62, 0.3, 0.4)), [-0.75, -0.45, -0.55, 0.75, 0.65, 0.55], 0x3f86dc), 0, 0.92], [box(0.04, 0.24, 0.04, 0.02, RED), 0.7, 1.15, 0.1], [box(0.13, 0.09, 0.04, 0.03, RED), 0.82, 1.32, 0.1]); e.position.set(0, 0.92, 0.42); g.add(e); return g; },
  clock: () => { const g = parts([disc(0.58, 0.2, ORANGE), 0, 0.78], [disc(0.46, 0.05, CREAM), 0, 0.78, 0.2], [rod([0, 0, 0], [0, 0.3, 0], 0.035, INK, { lumps: 0.2 }), 0, 0.78, 0.29], [rod([0, 0, 0], [0.17, 0.08, 0], 0.045, INK, { lumps: 0.2 }), 0, 0.78, 0.29]); for (const s of [-1, 1]) g.add(...parts([ball(0.2, RED), s * 0.36, 1.36], [rod([0, 0, 0], [s * 0.14, -0.24, 0], 0.08, RED), s * 0.32, 0.32]).children); return g; },
  bank: () => { const g = parts([box(0.92, 0.09, 0.55, 0.06, 0xe9dcc6), 0, 0.09], [box(0.74, 0.42, 0.34, 0.06, 0xc9694c), 0, 0.6, -0.08], [box(0.92, 0.07, 0.55, 0.05, 0xe9dcc6), 0, 1.06], [P((x, y, z) => Math.max(Math.abs(z) - 0.44, -y, (Math.abs(x) * 0.55 + y - 0.46) * 0.876) - 0.04, [-1, -0.1, -0.6, 1, 0.65, 0.6], 0xd9553b), 0, 1.15]); for (const x of [-0.66, -0.22, 0.22, 0.66]) g.add(...parts([rod([0, -0.32, 0], [0, 0.32, 0], 0.1, CREAM), x, 0.58, 0.34]).children); return g; },
  cloud: () => eyes(parts([P(op.blend(0.14, sd.sphere(-0.48, 0, 0, 0.36), sd.sphere(0, 0.18, 0, 0.5), sd.sphere(0.5, 0, 0, 0.38), sd.box(0, -0.18, 0, 0.7, 0.18, 0.3, 0.16)), [-1, -0.55, -0.65, 1, 0.8, 0.65], 0xf4f8ff), 0, 0.85], [smile(0.14), 0, 0.82, 0.48]), 0.1, 0.18, 1.03, 0.45),
  bucket: () => parts([P(op.carve(0.03, sd.cone(0, 0, 0, 0.45, 0.62, 0.95), sd.cylinder(0, 0.75, 0, 0.48, 0.55, 0.05)), [-0.8, -0.1, -0.8, 0.8, 1.1, 0.8], 0x2fa7a0)], [box(0.28, 0.36, 0.03, 0.03, 0xffffff, { lumps: 0.3 }), -0.13, 1.0, 0.05], [box(0.26, 0.34, 0.03, 0.03, 0xffd9a8, { lumps: 0.3 }), 0.17, 0.95, -0.12]),
  lock: () => parts([box(0.6, 0.45, 0.26, 0.14, 0xffc22e), 0, 0.46], [P(op.carve(0.02, sd.torus(0, 0, 0, 0.34, 0.1), (x, y, z) => -z - 5), [-0.55, -0.2, -0.55, 0.55, 0.2, 0.55], GREY), 0, 1.0], [disc(0.13, 0.03, INK, { lumps: 0.2 }), 0, 0.54, 0.26], [box(0.05, 0.13, 0.03, 0.02, INK, { lumps: 0.2 }), 0, 0.38, 0.26]),
  robot: () => eyes(parts([box(0.5, 0.3, 0.32, 0.1, GREY), 0, 0.32], [box(0.62, 0.42, 0.42, 0.14, 0x9fb4c8), 0, 1.0], [box(0.3, 0.06, 0.03, 0.03, DARK, { lumps: 0.2 }), 0, 0.77, 0.42], [rod([0, 0, 0], [0, 0.22, 0], 0.04, GREY), 0, 1.4], [ball(0.1, RED), 0, 1.68], [ball(0.13, ORANGE), -0.7, 1.0], [ball(0.13, ORANGE), 0.7, 1.0]), 0.16, 0.25, 1.1, 0.38),
  decision: () => { const board = (c, s) => { const m = P((x, y, z) => Math.max(Math.abs(z) - 0.05, Math.abs(y) - 0.15, s * x + Math.abs(y) * 0.8 - 0.62, -s * x - 0.42) - 0.03, [-0.8, -0.3, -0.2, 0.8, 0.3, 0.2], c, { lumps: 0.4 }); return m; }; return parts([box(0.36, 0.07, 0.3, 0.05, 0x8a5a3a), 0, 0.07], [rod([0, 0, 0], [0, 1.5, 0], 0.08, 0x8a5a3a), 0, 0.1], [board(0x5fc24a, 1), 0.1, 1.38, 0.1], [board(RED, -1), -0.1, 0.95, 0.1]); },
};

// Sculpting is the slow part, so every model is made once and then copied.
const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key).clone(); };
export const model = (kind, i) => { const v = kind === 'service' || kind === 'person' ? i % BODIES.length : 0; return once(`${kind}${v}`, () => {
  const g = MAKE[kind](v);
  // A torus lies flat: stand the shackle of the lock up.
  if (kind === 'lock') g.children[1].rotation.x = Math.PI / 2;
  return g;
}); };
export const message = (color) => once(`msg${color}`, () => envelope(color));
export const slab = (w, h, d, color) => once(`slab${w.toFixed(1)}|${d.toFixed(1)}|${h}|${color}`, () => box(w / 2, h / 2, d / 2, h * 0.45, color, { lumps: 0.3, detail: 36 }));
