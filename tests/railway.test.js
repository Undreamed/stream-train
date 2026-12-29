import assert from "node:assert/strict";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";
import { T, build } from "./lay.js";

const { Railway, SPEEDS } = await import(`../${FOLDER}/bin/railway.js`), { locate } = await import(`../${FOLDER}/bin/network.js`);
// Drives in small steps and calls each(train, seconds) after every one
const drive = (railway, seconds, each = () => {}, from = railway.at) => { for (let t = 0.05; t <= seconds + 1e-9; t += 0.05) { railway.advance(from + t * 1000); each(railway.trains[0], t); } };

test("one train per connected piece, and it gets around", () => {
  const { railway, name } = build(["###", "#.#", "###"]), seen = new Set();
  assert.equal(railway.trains.length, 1);
  drive(railway, 25, ({ n }) => seen.add(name(n)));
  assert.equal(seen.size, 8);
});
test("tap the train: it stops within a moment, tap again: it goes on", () => {
  const { railway } = build(["#####"]), [train] = railway.trains;
  drive(railway, 3);
  assert.ok(Math.abs(train.v - SPEEDS.cozy) < 0.01);
  assert.equal(railway.operate(train.n), "stop");
  drive(railway, 1);
  const { n, s } = train;
  drive(railway, 5);
  assert.deepEqual([train.v, train.n, train.s], [0, n, s]);
  assert.equal(railway.operate(train.n), "go");
  drive(railway, 2);
  assert.ok(train.v > 0 && (train.n !== n || train.s !== s));
});
test("tap free track: the train brakes gently, stops in the middle of that tile, and the signal is gone", () => {
  const { railway, n } = build(["#####", "#...#", "#####"]), goal = n(4, 2), [train] = railway.trains;
  drive(railway, 2);
  assert.equal(railway.operate(goal), "halt");
  let hardest = 0, v = train.v;
  drive(railway, 40, (one) => { hardest = Math.max(hardest, v - one.v); v = one.v; });
  assert.ok(train.stands && train.n === goal && train.s === train.length / 2 && !railway.tiles[goal].halt);
  assert.ok(hardest < SPEEDS.cozy * 0.15, `brakes by ${hardest} in one step`);
  assert.equal(railway.operate(goal), "go");
});
test("a signal can be taken away, and a waiting train sets off for a new one", () => {
  const { railway, n } = build(["#####", "#...#", "#####"]), [train] = railway.trains;
  const free = [0, 1, 2, 3, 4].map((x) => n(x, 2)).find((one) => !railway.cars(train).some((car) => car.n === one));
  assert.deepEqual([railway.operate(free), railway.operate(free)], ["halt", "clear"]);
  railway.operate(train.n);
  drive(railway, 2);
  assert.equal(railway.operate(free), "halt");
  drive(railway, 40);
  assert.ok(train.stands && train.n === free);
});
test("track the switches do not lead to: tapping stops the train instead", () => {
  const { railway, n } = build(["#####", "#.#.#", "#####"]), [train] = railway.trains;
  Object.assign(train, railway.piece(n(0, 0), 2), { s: 10 }); // round the outside, clockwise
  train.trail = railway.behind(train);
  assert.equal(railway.reaches(train, n(2, 1)), false);
  assert.equal(railway.operate(n(2, 1)), "stop");
  assert.equal(railway.operate(n(2, 2)), "switch"); // the one it meets at the toe
  assert.equal(railway.reaches(train, n(2, 1)), true);
});
test("tunnels take as long as chosen", () => {
  const time = (tunnel) => { const { railway } = build(["##.....##"], { settings: { tunnel } }), [train] = railway.trains; let hidden = 0, done = 0; drive(railway, 60, (one) => { if (one.s > one.length) hidden += 0.05; else if (hidden) { done ||= hidden; hidden = 0; } }); assert.equal(train.v, SPEEDS.cozy); return done; };
  for (const [tunnel, seconds] of [["short", 1], ["fitting", 4], ["real", 12]]) assert.ok(Math.abs(time(tunnel) - seconds) < 0.15, `${tunnel}: ${time(tunnel)}`);
});
test("cars follow the engine: always 20 and 19 apart, also around curves", () => {
  const { railway } = build(["###", "#.#", "###"]);
  drive(railway, 30, (train) => assert.equal(railway.cars(train).length, 3));
});
test("watched or not, the train ends up in the same place, and signals count either way", () => {
  const [one, two, three] = [0, 0, 0].map(() => build(["##.##", "#...#", "#####"]).railway);
  for (const railway of [one, two, three]) drive(railway, 3);
  drive(one, 200);
  two.advance(two.at + 200e3);
  const [[a], [b]] = [one.trains, two.trains];
  assert.ok(a.n === b.n ? Math.abs(a.s - b.s) < 1 : Math.min(a.s, b.s) < 1, `${a.n} ${a.s}, ${b.n} ${b.s}`);
  const goal = three.net.live.find((n) => !three.trainOn(n) && n !== three.trains[0].n);
  three.operate(goal);
  three.advance(three.at + 3600e3);
  assert.ok(three.trains[0].stands && three.trains[0].n === goal);
});
test("changing connections: the train stays on its tile, survives a restart, and a new neighbor joins in", () => {
  const { railway, n } = build(["#####", "#####"]), at = n(2, 0);
  assert.ok(railway.reshape(at) && railway.net.isSwitch(at));
  const again = new Railway(JSON.parse(JSON.stringify(railway)), railway.at);
  again.configure({}, railway.at);
  assert.deepEqual(again.net.links, railway.net.links);
  for (let i = 0; i < 60; i++) {
    railway.reshape((i * 7) % 10);
    drive(railway, 1, () => { for (const train of railway.trains) assert.ok(railway.net.links[train.n][train.from] && railway.net.links[train.n][train.to]); });
    assert.equal(railway.trains.length, new Set(railway.net.live.map((one) => railway.net.part[one])).size);
  }
});
test("turning around: the cars stay where they are, the engine changes ends, and it goes on the other way", () => {
  for (const drawing of [["###", "#.#", "###"], ["##..##", "#....#", "######"], ["#####", "#.#.#", "#####"], ["#"], ["##"]]) for (let seconds = 0.5; seconds < 40; seconds += 0.7) {
    const { railway } = build(drawing), [train] = railway.trains, spots = () => railway.cars(train).map(({ car, n, from, to, s, r }) => [car, n, ...locate(from, to, s, r).slice(0, 2).map((v) => Math.round(v * 10) / 10 + 0)]);
    drive(railway, seconds);
    const before = spots(), { n } = train;
    assert.ok(railway.reverse(n));
    const after = spots(), middle = before.find(([car]) => car === 0), last = after.find(([car]) => car === 2);
    if (middle && last) assert.ok(middle[1] === last[1] && Math.hypot(middle[2] - last[2], middle[3] - last[3]) < 1.5, `${drawing} after ${seconds}: ${middle} | ${last}`);
    assert.equal(Boolean(before.find(([car]) => car === 2)), Boolean(after.find(([car]) => car === 0)), `${drawing} after ${seconds}`);
    drive(railway, 15, (one) => assert.ok(railway.net.links[one.n][one.from] && railway.net.links[one.n][one.to] && one.s >= 0));
  }
});
test("turning around on a round trip visits the tiles in the opposite order", () => {
  const { railway } = build(["###", "#.#", "###"]), [train] = railway.trains, order = (seconds) => { const seen = []; drive(railway, seconds, ({ n }) => { if (seen.at(-1) !== n) seen.push(n); }); return seen; };
  const there = order(22), back = (railway.reverse(train.n), order(22)), next = new Map(there.slice(1).map((n, i) => [there[i], n]));
  assert.ok(back.slice(2).every((n, i) => next.get(n) === back[i + 1]), `${there} | ${back}`);
});
test("a restart forgets nothing, and nonsense in the saved state does no harm", () => {
  const { railway, n } = build(["#####", "#.#.#", "#####"]);
  drive(railway, 7);
  railway.operate(n(2, 0));
  const again = new Railway(JSON.parse(JSON.stringify(railway)), railway.at);
  again.configure({}, railway.at);
  const [a, b] = [railway.trains[0], again.trains[0]];
  assert.deepEqual([b.n, b.from, b.to, again.trains.length, again.tiles[n(2, 0)].turn], [a.n, a.from, a.to, 1, railway.tiles[n(2, 0)].turn]);
  assert.ok(Math.abs(a.s - b.s) < 0.1);
  assert.deepEqual(again.cars(b).map(({ n: at }) => at), railway.cars(a).map(({ n: at }) => at));
  for (const saved of [null, {}, { tiles: 5, trains: 7 }, { trains: [null, { tile: 3 }] }, { ...JSON.parse(JSON.stringify(railway)), trains: [{ tile: railway.tiles[0].id, from: 9, to: "x", s: -1e9 }] }]) { const one = new Railway(saved, T); one.configure({}, T); one.advance(T + 5000); one.advance(T); one.advance(T + 1e12); assert.ok(one.trains.every(({ s }) => Number.isFinite(s))); }
});
test("changing the track: the train stays if its tile stays, otherwise a new one comes", () => {
  const { railway, n } = build(["#####", "#...#", "#####"]), [train] = railway.trains;
  drive(railway, 5);
  const other = railway.net.live.find((one) => !railway.cars(train).some((car) => car.n === one));
  railway.tiles[other].gone = T;
  railway.places.link();
  assert.ok(railway.lay() && !railway.lay());
  assert.equal(railway.trains[0], train);
  const lost = train.n;
  railway.tiles[lost].gone = T;
  railway.places.link();
  railway.lay();
  assert.ok(railway.trains.length === 1 && railway.trains[0].n !== lost);
  drive(railway, 20);
  for (const tile of railway.tiles) tile.gone = T;
  railway.places.link();
  railway.lay();
  assert.equal(railway.trains.length, 0);
  assert.equal(railway.operate(n(0, 0)), null);
});
test("between two pages the train shows up on both", () => {
  const { railway, n } = build([["...##"], ["##..."]], { books: ["A", "A"] }), both = new Set();
  drive(railway, 30, (train) => { for (let car = 0; car < 3; car++) { const at = railway.cars(train).filter((one) => one.car === car); if (at.length === 2) both.add(at.map((one) => one.n).sort().join()); } });
  assert.deepEqual([...both], [[n("0:4", 0), n("1:0", 0)].sort().join()]);
});
