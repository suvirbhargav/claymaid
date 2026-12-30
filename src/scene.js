// Turns a layout into a clay table that plays the links one after another, twelve poses a second.
import * as THREE from 'three';
import { claySet, setupRenderer, squash, clay } from '../vendor/claymation/claykit.js';
import { text } from '../vendor/claymation/claytext.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { TILE } from './layout.js';
import { model, message, slab, INK } from './models.js';
import { timeline, STEP, LEAD } from './timeline.js';

export const FPS = 12;
const PAPER = 0xf7c948, ROAD = 0x9a5a35, DOOR = 0.44;
const TILES = [0xfff1d6, 0xcfe8f7, 0xf9d3dd, 0xd6ecc4, 0xe2d6f5, 0xffdcb0], MATS = [0, 0x6fb4dc, 0xe88aa5, 0x8cc36c, 0xa98bdc, 0xf09a4a];
// The colour of a group, the same on every level: tone is the place of the group in the diagram.
const tint = (tone) => (tone === undefined ? 0 : 1 + (tone % (TILES.length - 1)));
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const ease = (u) => u * u * (3 - 2 * u);
const bump = (t, a, d = 0.5, k = 0.14) => { const u = seg(t, a, a + d); return u > 0 && u < 1 ? 1 + k * Math.sin(u * Math.PI * 2) : 1; };
const drawable = (s) => s.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').trim();

// Two lines when a name is long, split where the lines come out most even.
function wrap(label) {
  if (label.includes('\n')) return label.split('\n').slice(0, 2).join('\n');
  const w = label.split(/\s+/);
  if (label.length < 12 || w.length < 2) return label;
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  return cuts.sort((a, b) => Math.max(...a.map((x) => x.length)) - Math.max(...b.map((x) => x.length)))[0].join('\n');
}
const signs = new Map();
function sign(label, width, max, left = false) {
  const s = left ? drawable(label).replace(/\n/g, ' ') || '?' : wrap(drawable(label) || '?'), key = `${s}|${width}|${max}`;
  if (!signs.has(key)) {
    const g = text(s.length > 44 ? s.slice(0, 42) + '..' : s, INK, { size: 1, weight: 0.1, lineHeight: 1.35 });
    const b = new THREE.Box3().setFromObject(g), size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
    const k = Math.min(max, width / size.x), inner = new THREE.Group();
    g.position.set(left ? -b.min.x : -mid.x, -b.min.y, 0); inner.add(g); inner.scale.setScalar(k);
    signs.set(key, inner);
  }
  return signs.get(key).clone();
}

// A paper tag that names what a message carries.
function tag(label) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '700 44px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.font = font;
  const s = label.replace(/\n/g, ' '), short = s.length > 36 ? s.slice(0, 35) + '…' : s, w = Math.ceil(x.measureText(short).width) + 56;
  c.width = w; c.height = 80; x.font = font;
  x.fillStyle = '#fffaf0'; x.beginPath(); x.roundRect(2, 2, w - 4, 76, 30); x.fill();
  x.fillStyle = '#43283a'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(short, w / 2, 42);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false }));
  m.scale.set((w / 80) * 0.52, 0.52, 1); m.renderOrder = 9;
  return m;
}

// inset and head say how much of the canvas the page covers at the bottom and at the top, in pixels.
export function createTable(canvas, inset = () => 0, head = () => 0) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 400), controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { maxPolarAngle: 1.35, minDistance: 4, enableDamping: false });
  let scene = null, live = null, own = [], dirty = true, frame = -1, moved = false, corners = [], steep = 1, film = null, spots = [];
  const ray = new THREE.Raycaster(), hit = new THREE.Vector3();
  // While filming, the picture has the size of the film and not of the page.
  const shape = () => film ?? { w: canvas.clientWidth || 1, h: canvas.clientHeight || 1, low: inset(), top: head() };
  controls.addEventListener('change', () => { dirty = true; });
  controls.addEventListener('start', () => { moved = true; });
  const keep = (x) => { own.push(x); return x; };

  // Move back until every corner fits, and centre what the viewer sees rather than the table.
  // The caption and buttons cover the lowest part of the canvas, and Back the top, so the table stays between them.
  function fit() {
    const { w, h, low: covered, top = 0 } = shape(), low = -1 + (2 * covered) / h, high = Math.min(0.94, 1 - (2 * top) / h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const dir = new THREE.Vector3(0, steep, 1).normalize(), target = new THREE.Vector3(0, 0.4, 0), v = new THREE.Vector3();
    let dist = 30;
    for (let k = 0; k < 10; k++) {
      camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target); camera.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const c of corners) { v.copy(c).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const tall = Math.tan((camera.fov * Math.PI) / 360) * dist;
      target.x += ((x0 + x1) / 2) * tall * camera.aspect;
      target.z -= (((y0 + y1) / 2 - (low + high) / 2) * tall) / dir.y;
      dist = Math.max(9, dist * Math.max((x1 - x0) / 1.88, (y1 - y0) / (high - low)));
    }
    camera.position.copy(target).addScaledVector(dir, dist);
    controls.maxDistance = dist * 2.5; controls.target.copy(target); controls.update(); moved = false; dirty = true;
  }

  function show(plan) {
    for (const x of own) x.dispose();
    own = []; scene = new THREE.Scene(); scene.background = new THREE.Color(PAPER);
    const spanX = Math.max(...plan.nodes.map((n) => Math.abs(n.x))) + TILE.w, spanZ = Math.max(...plan.nodes.map((n) => Math.abs(n.z))) + TILE.d;
    const size = Math.max(8, 2 * Math.max(spanX, spanZ));
    const set = claySet(scene, { light: 'studio', backdrop: PAPER, size, back: size, shadowSize: Math.hypot(spanX, spanZ) + 1 });
    setupRenderer(renderer, set); renderer.shadowMap.autoUpdate = false;
    keep(set.backdrop.geometry); keep(set.backdrop.material); keep(set.key.shadow);
    const put = (m, x, y, z, to = scene) => { m.position.set(x, y, z); to.add(m); return m; };
    corners = [];
    // Links that run towards the viewer hide behind the models unless seen from higher up.
    steep = plan.direction === 'LR' || plan.direction === 'RL' ? 1.05 : 1.9;
    const corner = (x, z, hw, hd, top) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, top]) corners.push(new THREE.Vector3(x + sx * hw, y, z + sz * hd)); };

    for (const g of plan.groups) if (g.clear) {
      const w = g.x1 - g.x0, d = g.z1 - g.z0, x = (g.x0 + g.x1) / 2, z = (g.z0 + g.z1) / 2, c = tint(g.tone);
      put(slab(w, 0.07, d, MATS[c]), x, 0.035, z);
      const s = put(sign(g.label, w - 0.8, 0.3, true), g.x0 + 0.35, 0.07, g.z1 - 0.25); s.rotation.x = -1.1;
      corner(x, z, w / 2, d / 2, 0.1);
    }
    const boxes = new Map(plan.nodes.map((n, i) => {
      const g = put(new THREE.Group(), n.x, 0, n.z);
      put(slab(TILE.w, 0.16, TILE.d, TILES[tint(n.tone)]), 0, 0.12, 0, g);
      // A closed group has a frame round its tile: there is more inside. The frame lies just above a mat it may stand on.
      if (n.opens) put(slab(TILE.w + DOOR, 0.07, TILE.d + DOOR, MATS[tint(n.tone)]), 0, 0.08, 0, g);
      const body = put(model(n.kind, i), 0, 0.2, -0.5, g); body.scale.setScalar(0.92);
      const s = put(sign(n.label, TILE.w - 0.35, 0.32), 0, 0.21, 1.12, g); s.rotation.x = -1.1;
      const eyes = []; body.traverse((o) => { if (o.name === 'eye') eyes.push(o); });
      const edge = n.opens ? DOOR / 2 : 0;
      corner(n.x, n.z, TILE.w / 2 + edge, TILE.d / 2 + edge, 0.2); corners.push(new THREE.Vector3(n.x, 2, n.z - 0.5));
      return [n.id, { ...n, g, body, eyes, i }];
    }));

    spots = [...boxes.values()].map((b) => ({ id: b.id, opens: Boolean(b.opens), room: new THREE.Box3().setFromObject(b.g) }));

    const road = keep(clay(ROAD, { detail: 0.6 })), up = new THREE.Vector3(0, 1, 0);
    const shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; };
    const links = plan.edges.filter((e) => !e.hidden).map((e) => {
      if (!e.points.length) return { ...e, at: (u) => { const n = boxes.get(e.from); return new THREE.Vector3(n.x + 0.9 * Math.cos(u * 2 * Math.PI), 1.2 + 1.3 * Math.sin(u * Math.PI), n.z + 0.5); } };
      const y = 0.12, curve = new THREE.CatmullRomCurve3(e.points.map((p) => new THREE.Vector3(p.x, y, p.z)), false, 'centripetal');
      const len = curve.getLength(), r = e.style === 'thick' ? 0.12 : 0.07, a = e.both ? 0.3 / len : 0, b = e.arrow ? 1 - 0.3 / len : 1;
      if (e.style === 'dotted') {
        const bead = keep(new THREE.SphereGeometry(0.085, 14, 10)), n = Math.max(2, Math.round(((b - a) * len) / 0.3));
        for (let k = 0; k <= n; k++) { const m = shadow(new THREE.Mesh(bead, road)); m.position.copy(curve.getPointAt(a + ((b - a) * k) / n)); scene.add(m); }
      } else {
        const pts = Array.from({ length: 40 }, (_, k) => curve.getPointAt(a + ((b - a) * k) / 39));
        scene.add(shadow(new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, r, 10)), road)));
      }
      const head = (u, sign) => { const m = shadow(new THREE.Mesh(keep(new THREE.ConeGeometry(r + 0.13, 0.4, 20)), road)), d = curve.getTangentAt(u).multiplyScalar(sign); m.quaternion.setFromUnitVectors(up, d); m.position.copy(curve.getPointAt(u)).addScaledVector(d, -0.2); scene.add(m); };
      if (e.arrow) head(1, 1);
      if (e.both) head(0, -1);
      return { ...e, at: (u) => curve.getPointAt(u).add(new THREE.Vector3(0, 0.42 + 0.5 * Math.sin(u * Math.PI), 0)) };
    });
    for (const l of links) {
      l.msg = message(l.style === 'dotted' ? 0xffd9a8 : 0xffffff); l.msg.rotation.x = -0.5; l.msg.scale.setScalar(1.25); scene.add(l.msg);
      if (l.label) { l.tag = tag(l.label); keep(l.tag.material.map); keep(l.tag.material); scene.add(l.tag); }
    }
    const count = links.length ? Math.max(...links.map((l) => l.step)) + 1 : 0;
    const names = (id) => boxes.get(id).label.replace(/\n/g, ' ');
    const steps = Array.from({ length: count }, (_, s) => links.filter((l) => l.step === s).map((l) => ({ from: names(l.from), to: names(l.to), label: l.label.replace(/\n/g, ' '), both: l.both })));

    live = { steps, ...timeline(count),
      pose(t) {
        const beat = new Map(), look = new Map();
        for (const l of links) {
          const u = t - LEAD - l.step * STEP, on = u >= 0.2 && u < 1.75;
          l.msg.visible = on; if (l.tag) l.tag.visible = u >= 0.2 && u < STEP - 0.1;
          const go = ease(seg(u, 0.25, 1.65)), p = l.at(l.both ? 1 - Math.abs(1 - 2 * go) : go);
          l.msg.position.copy(p); l.msg.rotation.z = 0.12 * Math.sin(u * 9);
          if (l.tag) l.tag.position.set(p.x, p.y + 0.72, p.z);
          if (u > 0 && u < STEP) {
            beat.set(l.from, (beat.get(l.from) ?? 1) * bump(u, 0, 0.45)); beat.set(l.to, (beat.get(l.to) ?? 1) * bump(u, l.both ? 0.95 : 1.6, 0.55, 0.18));
            if (on) for (const id of [l.from, l.to]) look.set(id, p);
          }
        }
        for (const [id, b] of boxes) {
          squash(b.body, (beat.get(id) ?? 1) * (1 + 0.012 * Math.sin(t * 3 + b.i * 1.7))); b.body.scale.multiplyScalar(0.92);
          const p = look.get(id), blink = (t + b.i * 0.7) % 3.1 < 0.09 ? 0.12 : 1;
          for (const e of b.eyes) { e.rotation.y = p ? Math.max(-0.7, Math.min(0.7, (p.x - b.x) * 0.4)) : 0; e.scale.y = blink; }
        }
      } };
    frame = -1; fit();
    return live;
  }

  return {
    show, fit,
    // Draw the pose for time t, but only when the pose or the view has changed.
    draw(t) {
      if (!live) return;
      const f = Math.floor(t * FPS + 1e-6);
      if (f !== frame) { frame = f; live.pose(f / FPS); renderer.shadowMap.needsUpdate = true; dirty = true; }
      if (dirty) { dirty = false; renderer.render(scene, camera); }
    },
    resize() {
      const { w, h } = shape();
      if (film || !canvas.clientWidth || !canvas.clientHeight) return;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false);
      if (moved) { camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; } else fit();
    },
    // Lends the canvas to a film: returns a function that draws time t, and one that gives the canvas back.
    // A view that the viewer has turned is kept.
    startFilm(width, height, low) {
      const was = { position: camera.position.clone(), target: controls.target.clone(), moved };
      film = { w: width, h: height, low }; controls.enabled = false;
      renderer.setPixelRatio(1); renderer.setSize(width, height, false);
      if (moved) { camera.aspect = width / height; camera.updateProjectionMatrix(); } else fit();
      return {
        draw: (t) => { frame = -1; this.draw(t); return canvas; },
        stop: () => {
          film = null; controls.enabled = true; frame = -1;
          camera.position.copy(was.position); controls.target.copy(was.target); moved = was.moved;
          this.resize(); controls.update();
        },
      };
    },
    picture() { renderer.render(scene, camera); return new Promise((done) => canvas.toBlob(done, 'image/png')); },
    // The closed group under a point of the page, if the box nearest to the viewer there is one.
    pick(x, y) {
      if (!live || film) return null;
      const r = canvas.getBoundingClientRect();
      camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
      let best = null, near = Infinity;
      for (const s of spots) if (ray.ray.intersectBox(s.room, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < near) { near = d; best = s; } }
      return best?.opens ? best.id : null;
    },
  };
}
