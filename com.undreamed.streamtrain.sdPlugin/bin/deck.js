// One device: which tiles it shows, the steam in the air, and the picture for every key.
import { DX, DY, locate } from "./network.js";
import { chance } from "./noise.js";
import { Watch } from "./places.js";
import { Scenery, gateOf } from "./scenery.js";

const HOURS = { day: 12, dusk: 19.3, night: 23 };
const LARGE = new Set([2, 7, 13]); // device types with 96 pixel keys, all others get 72
const LIVES = 1.5, RISES = 9, CHIMNEY = 5.8; // seconds, units per second, and how far in front of the middle

export class Deck {
  watch = new Watch();
  tiles = new Map(); // key number -> tile number
  puffs = [];
  last = 0;
  count = 0;

  constructor({ cols, rows, type }) { Object.assign(this, { cols, rows, scale: 2, scenery: new Scenery({ cols, rows, key: LARGE.has(type) ? 48 : 36 }) }); }
  // Returns the tiles that are new, or null if nothing had to be sorted
  sort(railway, remember) {
    const found = this.watch.sort(railway.places, { cols: this.cols, remember });
    if (!found) return null;
    this.tiles = found.spots;
    railway.lay();
    return found.fresh;
  }
  close() {
    this.watch.close();
    Object.assign(this, { tiles: new Map(), puffs: [], shown: false });
  }

  // t: seconds. Paints and returns true if there is anything new to see
  paint(railway, { light }, t, date = new Date()) {
    const { scenery, tiles } = this, { net } = railway, keyOf = new Map([...tiles].map(([i, n]) => [n, i])), hour = HOURS[light] ?? date.getHours() + date.getMinutes() / 60;
    const cars = railway.trains.flatMap((train) => railway.cars(train).filter(({ n }) => keyOf.has(n)).map((one) => ({ ...one, v: train.v, i: keyOf.get(one.n), tunnels: net.sides(one.n).filter((side) => net.links[one.n][side].keys).map((side) => [side, gateOf(net, one.n, side)]) })));
    this.puffs = this.puffs.filter(({ born }) => t >= born && t - born < LIVES);
    for (const engine of cars) if (!engine.car) this.steam(engine, t);
    this.moving = cars.some(({ v }) => v > 0);
    const calm = !cars.length && !this.puffs.length, look = `${Math.round(hour * 20)}`, fresh = scenery.lay(net, tiles);
    if (calm && !fresh && this.shown === look) return false;
    this.shown = calm ? look : false;
    this.moving ||= this.puffs.length > 0 && !cars.length;
    scenery.render(cars, this.puffs.map(({ x, y, born, drift }) => { const age = t - born; return { x: x + (drift * 5 + 2) * age * scenery.k, y: y - RISES * age * scenery.k, size: 1.3 + age * 1.9, alpha: 0.8 * (1 - age / LIVES) }; }), hour);
    return true;
  }
  steam({ i, from, to, s, r, v, tunnels }, t) {
    if (t - this.last < (v ? 0.24 : 0.8) && t >= this.last) return;
    const { scenery } = this, [cx, cy] = scenery.center(i), [x, y, a] = locate(from, to, s, r), px = x + Math.cos(a) * CHIMNEY, py = y + Math.sin(a) * CHIMNEY;
    if (tunnels.some(([side, gate]) => px * DX[side] + py * DY[side] > gate)) return;
    this.last = t;
    this.puffs.push({ x: cx + px * scenery.k, y: cy + (py - 12) * scenery.k, born: t, drift: chance(`${this.count++}`) - 0.5 });
  }
  // The picture of one key as raw scanlines
  image(i) { const { scenery: { pixels, pitch, key }, cols, scale } = this; return pixels.cut((i % cols) * pitch, Math.floor(i / cols) * pitch, key, scale); }
  get size() { return this.scenery.key * this.scale; }
}
