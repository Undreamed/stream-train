// The trains. One per connected piece of railway. Where a train is depends only on the time that has passed, so it keeps going while nobody looks.
import { CELL, Network, back } from "./network.js";
import { Places } from "./places.js";

export const SPEEDS = { cozy: CELL / 2.4, slow: CELL / 4, fast: CELL / 1.3 }; // units per second: a key takes 2.4, 4 or 1.3 seconds
export const CARS = [0, 20, 39], REACH = 11; // how far each car is behind the engine, and how far a car sticks out from its middle
const LONGEST = 4, SHORT = 1, LOOP = 64; // seconds in a tunnel, and the least length for one that turns around
const PICKUP = 1.2, STEP = 0.025, CREEP = 1.5, SIGHT = 130, AWAY = 24 * 3600; // seconds to full speed, and at most this much is caught up

export class Railway {
  constructor(saved = null, now = Date.now()) {
    this.places = new Places({ ...Places.clean({ tiles: saved?.tiles, pages: saved?.pages }, (raw) => ({ ...Network.clean(raw), halt: raw.halt === true }), now), create: () => ({ ...Network.fresh(), halt: false }), renamed: Network.renamed });
    this.at = Math.min(now, Number(saved?.at) || now);
    Object.assign(this, { speed: SPEEDS.cozy, tunnel: "fitting", single: false, trains: [], known: "" });
    this.saved = (Array.isArray(saved?.trains) ? saved.trains : []).map((one) => ({ n: this.tiles.findIndex(({ id }) => id === one?.tile), from: one?.from, to: one?.to, s: Number(one?.s) || 0, stands: one?.stands === true, v: 0 }));
  }
  get tiles() { return this.places.tiles; }
  toJSON() { const { at, tiles, places: { pages }, trains } = this; return { at, tiles, pages, trains: trains.map(({ n, from, to, s, stands }) => ({ tile: tiles[n].id, from, to, s: Math.round(s * 10) / 10, stands })) }; }

  // Whatever was set so far applies up to now
  configure({ speed, tunnel, pages }, now = Date.now()) {
    if (this.known) this.advance(now);
    Object.assign(this, { speed: SPEEDS[speed] ?? SPEEDS.cozy, tunnel, single: pages === "one", known: "" });
    this.lay();
  }
  // Lays the track again if any tile or page changed. Returns whether it did.
  lay() {
    const { tiles, places: { pages }, single } = this, known = JSON.stringify([single, tiles.map(({ gone, page, col, row, ties, toe }) => (gone ? 0 : [page, col, row, ties, toe])), Object.entries(pages).map(([id, { cols, left, right, book, leaf }]) => [id, cols, left, right, book, leaf])]);
    if (known === this.known) return false;
    const net = new Network(this.places, { single }), taken = new Set(), trains = [];
    Object.assign(this, { known, net });
    for (const train of this.saved ?? this.trains) {
      const { n, from, to } = train;
      if (!tiles[n] || tiles[n].gone || taken.has(net.part[n])) continue;
      taken.add(net.part[n]);
      const fits = net.links[n][from] && net.links[n][to] && from !== to, sides = net.sides(n), entry = fits ? from : (sides.find((side) => net.exit(n, side) === to) ?? sides[0]);
      trains.push(Object.assign(train, this.piece(n, entry, fits ? to : undefined)));
    }
    this.saved = null;
    for (const n of net.live) if (!taken.has(net.part[n])) {
      taken.add(net.part[n]);
      const piece = this.piece(n, net.sides(n).at(-1));
      trains.push({ ...piece, s: piece.length / 2, v: 0, stands: false });
    }
    for (const train of trains) { train.s = Math.min(train.s, train.length); train.trail = this.behind(train); }
    this.trains = trains;
    return true;
  }
  // One tile's worth of way: comes in on side from, leaves on side to, and may be followed by a tunnel
  piece(n, from, to = this.net.exit(n, from)) {
    const link = this.net.links[n][to], loops = link.to === n && link.side === to, { speed } = this, real = link.keys * CELL;
    const gap = !link.keys ? 0 : Math.max(loops ? LOOP : 0, this.tunnel === "real" ? real : this.tunnel === "short" ? SHORT * speed : Math.min(real, LONGEST * speed));
    return { n, from, to, length: this.net.length(n, from, to), gap };
  }
  // The pieces the rest of the train is on, after the track changed or at the start
  behind(train) {
    const trail = [];
    let last = train;
    for (let far = train.s; far < CARS.at(-1) + REACH; far += last.length + last.gap) {
      const { to: n, side } = this.net.links[last.n][last.from];
      trail.push((last = this.piece(n, this.net.exit(n, side), side)));
    }
    return trail;
  }

  advance(now) {
    const passed = Math.min(AWAY, (now - this.at) / 1000);
    this.at = now;
    if (!(passed > 0)) return; // clock set back
    for (const train of this.trains) {
      if (passed > 1) { if (!train.stands) { train.v = this.speed; this.move(train, passed * this.speed); } else train.v = 0; continue; }
      for (let left = passed; left > 1e-6; left -= STEP) this.drive(train, Math.min(STEP, left));
    }
  }
  drive(train, dt) {
    const push = this.speed / PICKUP, goal = train.stands ? 0 : Math.min(this.speed, Math.max(CREEP, Math.sqrt(1.8 * push * this.ahead(train))));
    train.v = train.v < goal ? Math.min(goal, train.v + push * dt) : Math.max(goal, train.v - push * 2 * dt);
    if (train.v) this.move(train, train.v * dt);
  }
  // How far it is to the next signal that says stop
  ahead(train) {
    let piece = train, far = -train.s;
    for (let first = true; far < SIGHT; first = false) {
      const middle = far + piece.length / 2;
      if (this.tiles[piece.n].halt && (!first || middle > 0)) return middle;
      far += piece.length + piece.gap;
      const { to, side } = this.net.links[piece.n][piece.to];
      piece = this.piece(to, side);
    }
    return Infinity;
  }
  move(train, distance) {
    for (;;) {
      const tile = this.tiles[train.n], middle = train.length / 2, whole = train.length + train.gap;
      if (tile.halt && train.s < middle && train.s + distance >= middle) { tile.halt = false; Object.assign(train, { s: middle, v: 0, stands: true }); return; }
      if (train.s + distance < whole) { train.s += distance; return; }
      distance -= whole - train.s;
      const { n, from, to, length, gap } = train, link = this.net.links[n][to];
      train.trail = [{ n, from, to, length, gap }, ...train.trail].slice(0, 3);
      Object.assign(train, this.piece(link.to, link.side), { s: 0 });
    }
  }

  // Where the cars are: [{ car, n, from, to, s, r }]. Cars inside a tunnel are left out, cars between two pages are listed for both.
  cars(train) {
    return CARS.flatMap((distance, car) => {
      const pieces = [train, ...train.trail];
      let s = train.s - distance, i = 0;
      while (s < 0 && pieces[i + 1]) { i++; s += pieces[i].length + pieces[i].gap; }
      const piece = pieces[i], found = [];
      if (s > piece.length) return [];
      const add = (n, from, to, at) => found.push({ car, n, from, to, s: at, r: this.net.radius(n, from, to) });
      add(piece.n, piece.from, piece.to, s);
      const { links } = this.net, page = (n) => this.tiles[n].page, before = links[piece.n][piece.from], next = links[piece.n][piece.to];
      if (s < REACH && !before.keys && page(before.to) !== page(piece.n)) add(before.to, back(before.side), before.side, CELL + s);
      if (s > piece.length - REACH && !next.keys && page(next.to) !== page(piece.n)) add(next.to, next.side, back(next.side), s - piece.length);
      return found;
    });
  }
  trainOn(n) { return this.trains.find((train) => this.cars(train).some((one) => one.n === n)); }
  // The tiles on which a train is waiting, as far as it can be seen
  get stops() { return new Set(this.trains.filter(({ stands, v }) => stands && !v).flatMap((train) => this.cars(train).slice(0, 1).map(({ n }) => n))); }
  // Does the train get to tile n, the way the switches are set right now?
  reaches(train, n) {
    const seen = new Set();
    for (let piece = train; ;) {
      const { to, side } = this.net.links[piece.n][piece.to], id = `${to} ${side}`;
      if (to === n) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      piece = this.piece(to, side);
    }
  }

  // Sends the train on the railway of tile n the other way. The engine moves to the other end, so all cars stay where they are.
  // Returns whether there is a train.
  reverse(n) {
    const train = this.trains.find((one) => this.net.part[one.n] === this.net.part[n]);
    if (!train) return false;
    const { to: next, side } = this.net.links[train.n][train.to];
    const way = [this.piece(next, side), train, ...train.trail].map(({ n: at, from, to, length, gap }) => ({ n: at, from, to, length, gap }));
    let s = train.s - CARS.at(-1), i = 1; // piece 0 is the one the engine gets to next
    while (s < 0 && way[i + 1]) { i++; s += way[i].length + way[i].gap; }
    const inside = s > way[i].length; // the last car is in the tunnel between piece i and the one ahead of it
    const turned = way.map((one, k) => ({ n: one.n, from: one.to, to: one.from, length: one.length, gap: way[k + 1]?.gap ?? 0 })), first = inside ? i - 1 : i, head = turned[first];
    Object.assign(train, this.piece(head.n, head.from, head.to), { s: inside ? head.length + way[i].length + way[i].gap - s : Math.max(0, way[i].length - s), v: 0, trail: turned.slice(0, first).reverse() });
    return true;
  }
  // Gives tile n the next of its possible connections. Returns whether there is more than one
  reshape(n) { return this.net.choose(n) && this.lay(); }
  // Uses what is on tile n. Returns what happened: "stop", "go", "switch", "halt" (stop here next time), "clear", or null
  operate(n) {
    const tile = this.tiles[n], here = this.trainOn(n), train = here ?? this.trains.find((one) => this.net.part[one.n] === this.net.part[n]);
    const flip = () => ((train.stands = !train.stands) ? "stop" : "go");
    if (!train) return null;
    if (here) return flip();
    if (this.net.isSwitch(n)) { tile.turn = !tile.turn; return "switch"; }
    if (tile.halt) { tile.halt = false; return "clear"; }
    if (!this.reaches(train, n)) return flip();
    tile.halt = true;
    train.stands = false;
    return "halt";
  }
}
