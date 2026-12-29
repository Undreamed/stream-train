// Paints the landscape of one deck, including the strips hidden between the keys: grass, track, tunnels, signals and trains.
import { GAP } from "./decks.js";
import { CELL, DX, DY, HALF, locate } from "./network.js";
import { chance, clamp, noise } from "./noise.js";
import { Pixels } from "./pixels.js";
import { Stack } from "./stack.js";

const GRASS = [[44, 88, 42], [54, 102, 46], [66, 118, 52], [80, 134, 58], [98, 150, 66]];
const GRAVEL = [[104, 96, 88], [120, 111, 101], [136, 127, 116], [152, 143, 131]], WOOD = [[84, 56, 36], [98, 66, 42]], STEEL = [208, 212, 220], UNSET = [58, 56, 66];
const FLOWERS = [[250, 214, 84], [240, 240, 236], [226, 108, 98], [176, 140, 230]];
const DARK = [15, 13, 18], IRON = [40, 40, 47], SHADE = [26, 26, 32];
const STONES = [[116, 112, 116], [136, 131, 133], [154, 149, 149]], MORTAR = [92, 88, 94], VAULT = [50, 46, 54];

// Color multipliers by hour
const LIGHTS = [[0, [0.34, 0.42, 0.7]], [5, [0.34, 0.42, 0.7]], [6.5, [0.96, 0.78, 0.8]], [8.5, [1, 1, 1]], [17, [1, 1, 1]], [19, [1.08, 0.82, 0.68]], [20.5, [0.64, 0.56, 0.78]], [22, [0.34, 0.42, 0.7]], [24, [0.34, 0.42, 0.7]]];
export function lightAt(hour) {
  const i = LIGHTS.findIndex(([h]) => h > hour), [a, from] = LIGHTS[i - 1], [b, to] = LIGHTS[i];
  return from.map((v, k) => v + ((to[k] - v) * (hour - a)) / (b - a));
}

// --- Trains ---
const LAMP = [255, 240, 176, 1], WINDOW = [255, 222, 132, 1], BRASS = [230, 184, 78];
function engine(u, v, z) {
  const o = Math.abs(v);
  if (z < 2) return Math.abs(u) < 9.5 && o < 4 ? (z < 1 ? SHADE : u % 4 > 1.4 ? [150, 46, 40] : IRON) : null;
  if (u >= 4.2 && u < 7.4 && o < 1.7 && z < 12) return z >= 11 ? DARK : z >= 9.5 ? BRASS : IRON; // chimney
  if (u >= 0 && u < 2.6 && o < 1.4 && z >= 7 && z < 9) return BRASS; // steam dome
  if (u > -9.6 && u < -2.4 && o < 4.7 && z < 11) { // cab
    if (z >= 10) return [58, 58, 68];
    if (z >= 9) return [44, 44, 52];
    if (z >= 5 && z < 8 && (o > 3.6 ? u > -7.8 && u < -4 : o < 2.8)) return WINDOW;
    return z < 4 ? [138, 32, 32] : [178, 44, 40];
  }
  if (u >= -2.4 && u < 9.4 && o < (z < 6 ? 3.7 : z < 7 ? 3 : z < 8 ? 2 : 0)) { // boiler
    if (u > 8.2) return z >= 3.5 && z < 6 && o < 1.3 ? LAMP : IRON;
    if ((u > 2.8 && u < 3.9) || (u > -1.2 && u < -0.2)) return BRASS;
    return z >= 7 ? [232, 98, 82] : z >= 5 ? [208, 62, 52] : z >= 3 ? [178, 44, 40] : [138, 32, 32];
  }
  return null;
}
const coach = ([low, high]) => (u, v, z) => {
  const o = Math.abs(v), e = Math.abs(u);
  if (e > 8.5) return e < 9.8 && o < 0.8 && z >= 1 && z < 2 ? SHADE : null; // coupling
  if (z < 2) return o < 3.8 ? (z < 1 ? SHADE : e % 5 > 2.4 ? [92, 92, 100] : IRON) : null;
  if (z >= 9) return z < 10 && o < 2.6 && e < 7.8 ? (e < 1.2 || Math.abs(e - 5) < 1 ? [150, 146, 140] : [236, 229, 212]) : null; // vents on the roof
  if (o > 4.4) return null;
  if (z >= 8) return e > 7.8 || o > 3.6 ? [172, 160, 142] : [214, 204, 184];
  if (z >= 4.6 && z < 7 && (o > 3.4 ? (u + 7.4) % 4.9 < 3.2 && e < 7.6 : o < 2 && e > 7.5)) return WINDOW;
  return z < 3.4 ? low : z < 4.4 ? BRASS : high;
};
const TRAIN = [engine, coach([[30, 70, 116], [48, 102, 158]]), coach([[34, 90, 66], [54, 126, 90]])];

// --- Tunnels: a mound that grows out of the same lawn, with a stone gate set into it ---
// Where the gate stands, seen from the middle of the key: { x, y, angle: the way in, kind }. In a curve it stands across the track before the bend is
// finished, the rest of the bend is under the mound. So a curve into a tunnel is as wide as any other.
const gates = new WeakMap();
export function gateOf(net, n, side) {
  if (!gates.has(net)) gates.set(net, new Map());
  const known = gates.get(net), id = n * 4 + side;
  if (known.has(id)) return known.get(id);
  const from = net.sides(n).find((one) => one !== side), bends = from !== (side + 2) % 4, second = Boolean(net.links[n][from].keys), r = net.radius(n, from, side);
  const far = side === 2 ? 11 : side === 0 ? (bends ? 4.5 : second ? 6 : 2) : bends || second ? 9 : 6; // close enough to show the mound. Upwards even closer, or the arch would be cut off
  let s = 0;
  while (s < CELL) { const [x, y] = locate(from, side, s, r); if (x * DX[side] + y * DY[side] >= far) break; s += 0.1; }
  const [x, y, angle] = locate(from, side, s, r), gate = { x, y, angle, kind: side === 2 ? "behind" : side === 0 && !bends ? "front" : "turned" };
  known.set(id, gate);
  return gate;
}
// Is a spot, seen from the middle of the key, already inside?
export const isInside = (gate, x, y, tolerance = 0) => (x - gate.x) * Math.cos(gate.angle) + (y - gate.y) * Math.sin(gate.angle) > tolerance;
const SUN = [-0.42, -0.62, 0.66], EDGE = 0.16; // light from the upper left, and how much of the foot of a mound fades into the lawn
const stone = (a, z) => (z % 3 < 0.9 || (a + (Math.floor(z / 3) % 2) * 2 + 40) % 4 < 0.9 ? MORTAR : STONES[Math.floor(chance(`${Math.round(a / 2)} ${Math.floor(z / 3)}`) * 3)]);
// The outline as seen on the key: a mound around the gate, or in front of the viewer
const moundOf = ({ x, y, angle, kind }) => (kind === "front" ? { x, y: y - 9.5, rx: 18, ry: 12 } : kind === "behind" ? { x, y: y + 3, rx: 16.5, ry: 16.5 } : { x: x + Math.cos(angle) * 8, y: y + Math.sin(angle) * 6 - 2.8, rx: 14.5, ry: 14.6 });
// One spot of a gate, seen from its foot: a color, null for nothing, or a number for how dark the way into the tunnel is there
function gateAt({ kind, angle }, x, y) {
  if (kind === "front") {
    const o = Math.abs(x), z = -y, arch = (r) => 5.2 + Math.sqrt(Math.max(0, r * r - o * o)) * 1.02;
    if (z < 0 || o > 9.4 || z > 14.6 - Math.max(0, o - 4) ** 2 * 0.16) return null;
    if (o < 5.8 && z < arch(5.8)) return clamp(0.45 + z * 0.14);
    if (o < 7.8 && z < arch(7.8)) return o < 1 ? STONES[2] : z > 5 ? (Math.floor((Math.atan2(z - 5.2, x) / Math.PI) * 9) % 2 ? STONES[2] : STONES[1]) : z % 3 < 0.9 ? MORTAR : STONES[2];
    return stone(x, z);
  }
  if (kind === "behind") { // only the top of the wall is left
    const o = Math.abs(x), rim = y - 3 + 16.5 * Math.sqrt(1 - Math.min(1, o / 16.5) ** 2);
    return o > 9 || rim < -0.6 || rim > 2.4 ? null : rim > 1.7 || (x + 40) % 3.6 < 0.8 ? MORTAR : STONES[Math.floor(chance(`${Math.floor((x + 40) / 3.6)}t`) * 2) + 1];
  }
  // From the side it would only be an edge, so it is turned a little towards the viewer, and more so the more the way in leads up
  const side = Math.cos(angle) < 0 ? -1 : 1, up = -Math.sin(angle), wide = 3.5 + 3 * Math.max(0, up), u = x * side - 0.6, foot = y - u * up * 0.45, v = foot + 4.4, hole = Math.hypot(u / wide, v / 8.8), rim = Math.hypot(u / (wide + 2), v / 11.1);
  if (foot > 6.4 || rim > 1) return null;
  if (hole < 1) return hole > 0.72 && u > 0.8 ? VAULT : clamp(0.5 + (u + 3) * 0.2); // a bit of the wall inside catches the light
  if (u > wide - 1.5 && chance(`${Math.round(x)}m${Math.round(y)}`) < 0.25 + (u - wide + 1.5) * 0.16) return null; // the far side is overgrown
  return rim > 0.94 ? MORTAR : Math.floor((Math.atan2(v * 0.6, u) + 4) * 3.6) % 2 ? STONES[1] : STONES[2];
}
// --- Small things beside the track. Light comes from the upper left ---
const LEAVES = [[22, 58, 38], [32, 78, 44], [48, 104, 52], [76, 136, 62], [112, 168, 78]], PINE = [[18, 50, 42], [26, 68, 50], [38, 90, 58], [62, 118, 70]], BARK = [88, 60, 40];
const pick = (colors, v) => colors[clamp(Math.floor(v * colors.length), 0, colors.length - 1)];
const ball = (colors, wide, tall, trunk = 0) => (u, v, z) => {
  const r = Math.hypot(u, v), h = z - trunk;
  if (h < 0) return r < 1.2 ? BARK : null;
  return h > tall || r > wide * Math.sqrt(Math.max(0, 1 - ((h - tall * 0.45) / (tall * 0.62)) ** 2)) ? null : pick(colors, 0.1 + (h / tall) * 0.6 - (u + v) * 0.055 + (chance(`${Math.round(u)}l${Math.round(v)}${Math.round(z)}`) - 0.5) * 0.25);
};
const THINGS = {
  tree: [ball(LEAVES, 4.2, 6.5, 2.5), { reach: 5, height: 10 }],
  fir: [(u, v, z) => { const r = Math.hypot(u, v), h = z - 2; if (h < 0) return r < 1.1 ? BARK : null; return r > 3.9 - h * 0.42 - (h % 3) * 0.35 ? null : pick(PINE, 0.2 + (h % 3 < 1 ? -0.1 : 0.15) + h * 0.05 - u * 0.08); }, { reach: 5, height: 11 }],
  bush: [ball(LEAVES, 3.2, 3.8), { reach: 4, height: 5 }],
  rock: [(u, v, z) => (Math.hypot(u * 0.85, v * 1.15) > 3 * Math.sqrt(Math.max(0, 1 - (z / 3) ** 2)) ? null : pick([[84, 86, 90], [112, 114, 116], [142, 144, 142], [172, 172, 166]], 0.4 + z * 0.12 - u * 0.12 - v * 0.05)), { reach: 4, height: 3 }],
  ...Object.fromEntries([1, 2, 3, 4].map((kind) => [`flowers${kind}`, [(u, v, z) => { const spot = chance(`${Math.round(u)}f${Math.round(v)}${kind}`); return spot < 0.72 || Math.hypot(u, v) > 3.6 ? null : z < 1 ? [40, 92, 44] : pick(FLOWERS, (spot - 0.72) / 0.28); }, { reach: 4, height: 2 }]])),
  // A small station house, its front with door, windows and clock towards the viewer
  station: [(u, v, z) => {
    const side = Math.abs(u), front = v > 0.6;
    if (z >= 7) return side < 5.6 - (z - 7) * 0.5 && Math.abs(v) < 2.7 - (z - 7) * 1.1 ? (z >= 8 ? [214, 104, 78] : Math.floor(u + 20) % 3 ? [184, 76, 58] : [156, 60, 48]) : null;
    if (side > 4.6 || Math.abs(v) > 1.6) return null;
    if (z >= 6) return [124, 48, 40];
    if (front && side < 1 && z < 3) return [104, 66, 44];
    if (front && side < 0.6 && z >= 4 && z < 5) return [250, 250, 244];
    if (front && side > 1.9 && side < 3.9 && z >= 2 && z < 4.2) return WINDOW;
    return z < 1 ? [150, 140, 128] : side > 4 ? [204, 186, 154] : [238, 222, 190];
  }, { reach: 7, height: 10 }],  signal: [(u, v, z) => { const r = Math.hypot(u, v), wide = Math.max(Math.abs(u), Math.abs(v)); if (z < 1) return r < 2 ? [70, 68, 74] : null; if (z < 5) return r < 0.8 ? [214, 214, 220] : null; if (z >= 11) return wide < 1.6 ? DARK : null; return wide < 2.6 ? (Math.abs(u) < 1.6 && z >= 6 && z < 9 ? [255, 74, 58, 1] : DARK) : null; }, { reach: 4, height: 12 }],
};
const DECOR = ["tree", "fir", "bush", "rock", "flowers1", "flowers2", null], LOW = ["bush", "rock", "flowers3", "flowers4", null], CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
export class Scenery {
  constructor({ cols, rows, key = 36 }) {
    const gap = Math.round(key * GAP), pitch = key + gap, w = cols * pitch - gap, h = rows * pitch - gap, k = pitch / CELL;
    Object.assign(this, { cols, rows, key, pitch, w, h, k, pixels: new Pixels(w, h), ground: null, laid: "", things: [], lit: new Float32Array(w * h) });
    this.train = TRAIN.map((look) => new Stack(look, { reach: 11, height: 12, k }));
    this.kinds = Object.fromEntries(Object.entries(THINGS).map(([name, [look, size]]) => [name, new Stack(look, { ...size, k })]));
    // Grass everywhere, the same for every layout
    this.lawn = new Pixels(w, h);
    const patch = noise(5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.lawn.data.set([...GRASS[Math.floor(clamp(0.42 + patch(x / 13, y / 9) * 0.8 + (chance(`${x},${y}`) - 0.5) * 0.42) * 4.99)], 255], (y * w + x) * 4);
  }
  center(i) { return [(i % this.cols) * this.pitch + (this.key - 1) / 2, Math.floor(i / this.cols) * this.pitch + (this.key - 1) / 2]; }

  // tiles: Map key number -> tile number. Everything that does not move, painted once
  // stops: Set of the tiles where a train is waiting, they get a platform and a small station
  lay(net, tiles, stops = new Set()) {
    const id = JSON.stringify([...tiles].map(([i, n]) => [i, net.tiles[n].id, net.pieces(n), net.sides(n).map((side) => net.links[n][side].keys > 0), net.tiles[n].halt, stops.has(n)]));
    if (id === this.laid) return false;
    const ground = Object.assign(new Pixels(this.w, this.h), { data: this.lawn.data.slice() }), { k } = this;
    Object.assign(this, { laid: id, things: [], ground });
    for (const [i, n] of tiles) {
      const [cx, cy] = this.center(i), pieces = net.pieces(n), sides = net.sides(n), tile = net.tiles[n];
      const along = (each) => { for (const [from, to, set] of pieces) { const r = net.radius(n, from, to), length = net.length(n, from, to); for (let s = 0; s <= length; s += 0.25) { const [x, y, a] = locate(from, to, s, r); each((v) => [Math.round(cx + (x - Math.sin(a) * v) * k), Math.round(cy + (y + Math.cos(a) * v) * k)], s, set); } } };
      const strip = (a, b, color) => (at, s, set) => { for (let v = a; v <= b; v += 0.5) { const [x, y] = at(v), c = color(x, y, s, set, v); if (c) ground.dot(x, y, c); } };
      for (let f = 0; f < 3; f++) { const [x, y] = [chance(`${tile.id}x${f}`) - 0.5, chance(`${tile.id}y${f}`) - 0.5]; ground.dot(cx + x * this.key, cy + y * this.key, FLOWERS[Math.floor(chance(`${tile.id}c${f}`) * 4)]); }
      for (const layer of [false, true]) { // the way that is set lies on top of the other one
        along((at, s, set) => { if (set === layer) strip(-7.6, 7.6, (x, y, on, is, v) => (Math.abs(v) < 6.8 || chance(`${x}e${y}`) > 0.5 ? GRAVEL[Math.floor(chance(`${y}g${x}`) * 4)] : null))(at, s, set); });
        along((at, s, set) => { if (set === layer && s % 6 >= 2 && s % 6 < 4) strip(-6, 6, (x, y) => WOOD[Math.floor(chance(`${x}w${y}`) * 2)])(at, s, set); });
        along((at, s, set) => { if (set === layer) for (const v of [-3.5, 3.5]) ground.dot(...at(v), set ? STEEL : UNSET); });
      }
      // Corners that neither a curve nor a hill needs
      const taken = ([x, y]) => pieces.some(([a, b]) => DX[a] + DX[b] === x && DY[a] + DY[b] === y) || sides.some((side) => net.links[n][side].keys && DX[side] * x + DY[side] * y > 0);
      let free = CORNERS.filter((corner) => !taken(corner));
      const house = stops.has(n) ? (free.shift() ?? [0, 1]) : null;
      if (house) free = this.platform(pieces, (from, to) => [net.radius(n, from, to), net.length(n, from, to)], house, cx, cy, free);
      for (const side of sides) if (net.links[n][side].keys) this.tunnel(gateOf(net, n, side), cx, cy);
      const place = (kind, [x, y], shift = 0) => {
        const px = Math.round(cx + x * (12.5 + shift) * k), py = Math.round(cy + (y < 0 ? -8.5 - shift : 13 + shift) * k);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -4; dx <= 5; dx++) if (Math.hypot((dx - 0.5) / 4.5, dy / 2) <= 1) ground.dot(px + dx, py + dy, [20, 34, 26], 0.32);
        this.things.push({ pixels: this.kinds[kind].view(), x: px, y: py, foot: py });
      };
      if (house) place("station", house, house[1] > 0 ? 1.4 : 0);
      if (tile.halt) place("signal", free.shift() ?? [1, 1], -1);
      free.forEach((corner, c) => { const list = corner[1] > 0 ? LOW : DECOR, kind = list[Math.floor(chance(`${tile.id}d${c}`) * list.length)]; if (kind) place(kind, corner, Math.floor(chance(`${tile.id}s${c}`) * 3) - 1); });
    }
    return true;
  }

  // A platform along the track that is set, on the side of the house, but not across any other track. Returns the corners that are still free
  platform(pieces, measure, [hx, hy], cx, cy, free) {
    const { k, ground } = this, [from, to] = pieces.at(-1), [r, length] = measure(from, to), spot = (s, v) => { const [x, y, a] = locate(from, to, s, r); return [x - Math.sin(a) * v, y + Math.cos(a) * v]; };
    const others = pieces.slice(0, -1).flatMap(([a, b]) => { const [radius, whole] = measure(a, b); return Array.from({ length: Math.ceil(whole) + 1 }, (_, s) => locate(a, b, s, radius)); });
    const far = (v) => { const [x, y] = spot(length / 2, v); return Math.hypot(x - hx * 12, y - hy * 12); }, side = far(10) < far(-10) ? 1 : -1, line = [];
    for (let s = 5; s <= length - 5; s += 0.25) {
      line.push(spot(s, side * 10));
      for (let v = 7.4; v <= 12.4; v += 0.5) {
        const [x, y] = spot(s, side * v);
        if (others.some(([u, w]) => Math.hypot(u - x, w - y) < 8.6)) continue;
        const px = Math.round(cx + x * k), py = Math.round(cy + y * k);
        ground.dot(px, py, v >= 7.9 && v < 9 ? [238, 232, 214] : v > 12 ? [112, 106, 100] : (px + py) % 4 ? [178, 170, 158] : [160, 152, 142]);
      }
    }
    return free.filter(([x, y]) => line.every(([u, v]) => Math.hypot(u - x * 12.5, v - y * 11) > 6));
  }
  // Everything is painted into the ground, trains leave out what is behind the gate. Only a mound in front of the viewer has to cover them.
  tunnel(gate, cx, cy) {
    const { k, ground, lawn, key } = this, { kind } = gate, shape = moundOf(gate), cover = [], reach = Math.ceil(key / 2) + 2, c = Math.cos(gate.angle), s = Math.sin(gate.angle);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const px = Math.round(cx + dx), py = Math.round(cy + dy), x = dx / k, y = dy / k, at = (py * this.w + px) * 4;
      if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
      const nx = (x - shape.x) / shape.rx, ny = (y - shape.y) / shape.ry, rough = (chance(`${px}h${py}`) - 0.5) * 0.05, r = Math.hypot(nx, ny) + rough, spot = gateAt(gate, x - gate.x, y - gate.y);
      const before = kind !== "behind" && !isInside(gate, x, y) && (kind === "front" || Math.abs((y - gate.y) * c - (x - gate.x) * s) < 8); // the track in front of the gate stays free
      if (r < 1 && !before) {
        const nz = Math.sqrt(1 - Math.min(1, r) ** 2), sun = nx * SUN[0] + ny * SUN[1] + nz * SUN[2], light = 0.56 + Math.round((sun * 0.74 + (chance(`${px}s${py}`) - 0.5) * 0.08) * 11) / 11;
        const solid = ny > 0.25 || kind === "front" ? clamp((1 - r) / EDGE) : 1, color = [0, 1, 2].map((one) => lawn.data[at + one] * light * (one === 2 ? 0.94 : 1));
        if (kind === "behind" && Math.abs(x - gate.x) < 12) cover.push([dx, dy, color, dy]);
        else ground.dot(px, py, color, solid);
      } else if (r < 1.14 && !before && nx + ny > 0) ground.dot(px, py, [18, 34, 24], 0.22 * (1.14 - r) / 0.14); // its shadow on the lawn
      else if (kind === "behind" && r < 1.12 && Math.abs(x - gate.x) < 8) ground.dot(px, py, DARK, 0.4);
      if (spot === null) continue;
      const color = typeof spot === "number" ? [0, 1, 2].map((one) => ground.data[at + one] + (DARK[one] - ground.data[at + one]) * (before || kind === "front" ? spot : 1)) : spot;
      if (kind === "behind") cover.push([dx, dy, color, dy]); else ground.dot(px, py, color);
    }
    if (cover.length) this.things.push({ pixels: cover, x: cx, y: cy, foot: cy + HALF * k });
  }
  // cars: [{ car, i: key number, from, to, s, r, tunnels: gates as from gateOf() }], puffs: [{ x, y, z, size, alpha }]
  render(cars, puffs, hour) {
    const { pixels, w, h, k, lit } = this, { data } = pixels, light = lightAt(hour), dark = light[0] < 0.9 && light[2] < 0.95;
    data.set(this.ground.data);
    lit.fill(0);
    const put = (x, y, color) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const at = y * w + x; data.set(color.length > 3 ? color.slice(0, 3) : color, at * 4); lit[at] = color[3] ?? 0; };
    const movers = cars.map((one) => {
      const [cx, cy] = this.center(one.i), [x, y, angle] = locate(one.from, one.to, one.s, one.r);
      return { ...one, cx, cy, x: Math.round(cx + x * k), y: Math.round(cy + y * k), angle, foot: cy + y * k };
    });
    const hidden = ({ cx, cy, tunnels }, x, y) => tunnels.some((gate) => isInside(gate, (x - cx) / k, (y - cy) / k, 0.6));
    for (const one of movers) {
      const seen = new Set();
      for (const [x, , , ground] of this.train[one.car].view(one.angle)) { const px = one.x + x + 1, py = one.y + ground + 1, id = py * w + px; if (!seen.has(id) && !hidden(one, px, py)) { seen.add(id); pixels.dot(px, py, [18, 24, 26], 0.35); } }
      if (dark && !one.car) this.beam(one, hidden);
    }
    for (const { pixels: shape, x, y, foot, ...one } of [...this.things, ...movers.map((one) => ({ ...one, pixels: this.train[one.car].view(one.angle) }))].sort((a, b) => a.foot - b.foot)) for (const [dx, dy, color, ground] of shape) if (!one.tunnels || !hidden(one, x + dx, y + ground)) put(x + dx, y + dy, color);
    for (const { x, y, size, alpha } of puffs) { const r = size * k; for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) if (dx * dx + dy * dy <= r * r) pixels.dot(x + dx, y + dy, dy > r * 0.3 ? [206, 208, 214] : [240, 240, 244], alpha); }
    if (light.every((v) => v === 1)) return;
    for (let at = 0; at < w * h; at++) { const glow = lit[at]; for (let c = 0; c < 3; c++) data[at * 4 + c] *= light[c] + (1 - light[c]) * glow; }
  }
  // The headlight on the ground
  beam(one, hidden) {
    const { w, h, k, lit } = this, c = Math.cos(one.angle), s = Math.sin(one.angle), far = 26 * k, size = Math.ceil(far);
    for (let y = -size; y <= size; y++) for (let x = -size; x <= size; x++) {
      const u = (x * c + y * s) / k - 9, v = Math.abs(y * c - x * s) / k, px = one.x + x, py = one.y + y;
      if (u < 0 || u > 17 || v > 3 + u * 0.4 || px < 0 || py < 0 || px >= w || py >= h || hidden(one, px, py)) continue;
      lit[py * w + px] = 0.75 * (1 - u / 17);
    }
  }
}
