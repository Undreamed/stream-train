// Turns track tiles into a railway: which tiles are connected, where the tunnels are, and where a train goes next.
//
// Tiles that touch are connected, also across the page edge, unless both already lead straight past each other: tracks side by side stay apart.
// The user can choose something else for every tile, see choices(). Every end that is left open looks for another open end and digs a tunnel to it:
// straight ahead first, then around the corner, then anywhere on the page, then on other pages of the profile, and finally to the other end of
// its own track. If a single end is left over, its tunnel turns around underground. So there is always a way on and a train never gets stuck.
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // sides: 0 up, 1 right, 2 down, 3 left
export const HALF = 24, CELL = HALF * 2; // from the middle of a key to halfway into the gap. All lengths on the track are in these units
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3], WIDE = 20, TIGHT = 16; // curve radius, and the one into a tunnel leading up, where there is less room
const TURN = 50, ASTRAY = 200, PAGE = 1000, OWN = 1e5, SELF = 1e6; // what makes a tunnel less attractive

export const back = (side) => (side + 2) % 4;
const sideOf = (dx, dy) => (dx ? (dx > 0 ? RIGHT : LEFT) : dy > 0 ? DOWN : UP);

export class Network {
  // single: every page for itself. Of a tile it needs, besides what Places stores, the fields fresh() returns
  constructor(places, { single = false } = {}) {
    const { tiles, pages } = places;
    Object.assign(this, { tiles, pages, single, links: tiles.map(() => [null, null, null, null]), next: tiles.map(() => [null, null, null, null]), live: tiles.flatMap(({ gone }, n) => (gone ? [] : [n])), part: tiles.map((_, n) => n) });
    for (const n of this.live) for (const m of places.around(n)) if (!single || tiles[n].page === tiles[m].page) this.next[n][sideOf(...places.side(n, m))] = m;
    this.connect();
    this.dig();
  }
  static fresh() { return { ties: {}, toe: null, turn: false }; } // ties: tile id -> connected or not, as chosen. toe: the side a switch branches from. turn: is it set to the branch?
  static renamed(tile, names) { tile.ties = Object.fromEntries(Object.entries(tile.ties).map(([id, on]) => [names.get(id) ?? id, on])); }
  static clean({ ties, toe, turn } = {}) { return { ties: Object.fromEntries(Object.entries(ties ?? {}).filter(([, on]) => typeof on === "boolean")), toe: [UP, RIGHT, DOWN, LEFT].includes(toe) ? toe : null, turn: turn === true }; }

  // next: which tile touches which side, connected or not
  connect() {
    const { tiles, next, live } = this, on = next.map((sides) => sides.map((m) => m !== null)), chosen = (n, m) => tiles[n].ties?.[tiles[m].id] ?? tiles[m].ties?.[tiles[n].id];
    const pairs = [DOWN, RIGHT].flatMap((side) => live.filter((n) => next[n][side] !== null).map((n) => [n, side, next[n][side]]));
    const set = ([n, side, m], value) => { on[n][side] = on[m][back(side)] = value; }, straight = (n, side) => on[n][(side + 1) % 4] && on[n][(side + 3) % 4];
    for (const pair of pairs) if (chosen(pair[0], pair[2]) === false) set(pair, false);
    for (const pair of pairs) { const [n, side, m] = pair; if (chosen(n, m) === undefined && straight(n, side) && straight(m, side)) set(pair, false); }
    for (const [n, side, m] of pairs) if (on[n][side]) this.join(n, side, m, back(side), 0);
  }
  // keys: how many keys a tunnel passes below, 0 for tiles that touch
  join(a, sideA, b, sideB, keys) {
    this.links[a][sideA] = { to: b, side: sideB, keys };
    this.links[b][sideB] = { to: a, side: sideA, keys };
    const [from, to] = [this.part[a], this.part[b]];
    if (from !== to) this.part = this.part.map((one) => (one === from ? to : one));
  }
  sides(n) { return [UP, RIGHT, DOWN, LEFT].filter((side) => this.links[n][side]); }

  dig() {
    const open = new Map(this.live.map((n) => [n, 2 - this.sides(n).length]).filter(([, ends]) => ends > 0));
    for (;;) {
      const list = [...open.keys()];
      let best = null;
      list.forEach((a, i) => { for (const b of list.slice(i)) { const found = this.offer(a, b, open.get(a)); if (found && !(best?.cost <= found.cost)) best = found; } });
      if (!best) break;
      this.join(best.a, best.sideA, best.b, best.sideB, best.keys);
      for (const n of [best.a, best.b]) if (open.get(n) > 1) open.set(n, 1); else open.delete(n);
    }
    for (const n of open.keys()) { const side = this.ahead(n, 1, 0); this.join(n, side, n, side, 2); } // nobody left: turn around
  }
  // Where an open end points by itself: straight on, or towards its partner if the tile touches nothing at all
  ahead(n, dx, dy) {
    const [used] = this.sides(n);
    return used !== undefined ? back(used) : Math.abs(dx) >= Math.abs(dy) ? sideOf(dx || 1, 0) : sideOf(0, dy);
  }
  offer(a, b, ends) {
    if (a === b) return ends > 1 ? { a, b, sideA: LEFT, sideB: RIGHT, cost: SELF, keys: 2 } : null;
    const { tiles, pages, single, links, part } = this, [one, two] = [tiles[a], tiles[b]], own = part[a] === part[b] ? OWN : 0;
    if (one.page === two.page) {
      const dx = two.col - one.col, dy = two.row - one.row, far = Math.abs(dx) + Math.abs(dy), sideA = this.ahead(a, dx, dy), sideB = this.ahead(b, -dx, -dy);
      if (!dx || !dy) {
        const to = sideOf(dx, dy), from = back(to);
        const fits = (n, side) => !links[n][side] && (links[n][back(side)] || !links[n].some((one) => one?.keys)); // two tunnels on one tile face each other, a corner has no room for both
        if (far > 1 && fits(a, to) && fits(b, from)) return { a, b, sideA: to, sideB: from, cost: far + TURN * ((to !== sideA) + (from !== sideB)), keys: far - 1 };
      }
      return { a, b, sideA, sideB, cost: ASTRAY + far + own, keys: far };
    }
    const here = pages[one.page], there = pages[two.page];
    if (single || !here.book || here.book !== there.book) return null;
    const on = there.leaf - here.leaf, way = Math.sign(on), sideA = this.ahead(a, way, 0), sideB = this.ahead(b, -way, 0), [first, last] = way > 0 ? [one, two] : [two, one];
    const keys = pages[first.page].cols - 1 - first.col + last.col + (Math.abs(on) - 1) * here.cols + Math.abs(one.row - two.row);
    return { a, b, sideA, sideB, cost: PAGE * Math.abs(on) + keys + TURN * ((sideA !== sideOf(way, 0)) + (sideB !== sideOf(-way, 0))) + own, keys: Math.max(1, keys) };
  }

  // The side a train leaves a tile on. Four sides make a crossing. Three make a switch: from its toe the way leads to one of the other two, and
  // from both of them always to the toe.
  exit(n, from) {
    const others = this.sides(n).filter((side) => side !== from);
    if (others.length !== 2) return others.length > 1 ? back(from) : others[0];
    const { toe, ways } = this.fork(n);
    return from === toe ? ways[this.tiles[n].turn ? 1 : 0] : toe;
  }
  isSwitch(n) { return this.sides(n).length === 3; }
  // A switch as { toe, ways: [straight on, branch] }
  fork(n) {
    const sides = this.sides(n), { toe: chosen } = this.tiles[n], toe = sides.includes(chosen) ? chosen : sides.find((side) => sides.includes(back(side)));
    return { toe, ways: sides.filter((side) => side !== toe).sort((a, b) => (b === back(toe)) - (a === back(toe))) };
  }
  // Every piece of track on a tile as [side, side, is it set?], the one that is set last
  pieces(n) {
    const sides = this.sides(n);
    if (sides.length === 4) return [[UP, DOWN, true], [LEFT, RIGHT, true]];
    if (sides.length === 2) return [[...sides, true]];
    const { toe, ways } = this.fork(n), { turn } = this.tiles[n];
    return [[toe, ways[0], !turn], [toe, ways[1], turn]].sort((one, two) => one[2] - two[2]);
  }

  // Everything a tile can be, depending on what it touches, as [{ sides, toe }]: straight, switches, curves, and with few neighbors also apart from them
  choices(n) {
    const near = [UP, RIGHT, DOWN, LEFT].filter((side) => this.next[n][side] !== null), just = (...sides) => ({ sides: sides.sort(), toe: null });
    if (near.length < 2) return near.length ? [just(...near), just()] : [];
    if (near.length === 2) return [just(...near), just(near[0]), just(near[1])];
    const pairs = near.flatMap((a, i) => near.slice(i + 1).map((b) => [a, b])), line = pairs.filter(([a, b]) => b === back(a)), curves = pairs.filter(([a, b]) => b !== back(a));
    const forks = line.flatMap(([a, b]) => near.filter((c) => c !== a && c !== b).flatMap((c) => [a, b].map((toe) => ({ sides: [a, b, c].sort(), toe })))), stem = near.length === 3 && near.find((side) => !near.includes(back(side)));
    return [...line.map((pair) => just(...pair)), ...(near.length === 4 ? [just(...near)] : []), ...forks, ...curves.map((pair) => just(...pair)), ...(stem === false ? [] : [{ sides: [...near], toe: stem }])];
  }
  // Which of its choices a tile is right now, or -1
  choice(n) {
    const sides = `${this.sides(n).filter((side) => !this.links[n][side].keys)}`, toe = this.isSwitch(n) ? this.fork(n).toe : null;
    return this.choices(n).findIndex((one) => `${one.sides}` === sides && (one.toe === null || one.toe === toe));
  }
  // Makes a tile the next one of its choices. Tiles next to it follow, everything else stays as it is. Build a new Network afterwards.
  // Returns whether there was anything to choose.
  choose(n) {
    const list = this.choices(n), { tiles, next, links } = this;
    if (list.length < 2) return false;
    const { sides, toe } = list[(this.choice(n) + 1) % list.length], known = new Set(tiles.map(({ id }) => id));
    const tie = (a, side, on) => { const b = next[a][side]; if (b === null) return; tiles[a].ties[tiles[b].id] = tiles[b].ties[tiles[a].id] = on; };
    for (const m of [n, ...next[n].filter((one) => one !== null)]) for (let side = 0; side < 4; side++) tie(m, side, Boolean(links[m][side] && !links[m][side].keys));
    for (let side = 0; side < 4; side++) tie(n, side, sides.includes(side));
    for (const id of Object.keys(tiles[n].ties)) if (!known.has(id)) delete tiles[n].ties[id];
    Object.assign(tiles[n], { toe, turn: false });
    return true;
  }
  radius(n, from, to) { return this.links[n][UP]?.keys && (from === UP || to === UP) ? TIGHT : WIDE; }
  length(n, from, to) { const r = this.radius(n, from, to); return to === back(from) ? CELL : 2 * (HALF - r) + (Math.PI / 2) * r; }
}

// Where something is that came in on side from and went s along towards side to: [x, y, angle], seen from the middle of the key.
// Before the beginning and after the end the track goes on straight.
export function locate(from, to, s, r) {
  const ax = DX[from], ay = DY[from], bx = DX[to], by = DY[to], straight = HALF - r, arc = (Math.PI / 2) * r;
  if (to === back(from) || s <= straight) return [ax * (HALF - s), ay * (HALF - s), Math.atan2(-ay, -ax)];
  if (s >= straight + arc) { const on = r + s - straight - arc; return [bx * on, by * on, Math.atan2(by, bx)]; }
  const angle = (s - straight) / r, sin = Math.sin(angle), cos = Math.cos(angle);
  return [(ax + bx - bx * cos - ax * sin) * r, (ay + by - by * cos - ay * sin) * r, Math.atan2(by * sin - ay * cos, bx * sin - ax * cos)];
}
