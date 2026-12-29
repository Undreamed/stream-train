import assert from "node:assert/strict";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";
import { T, build } from "./lay.js";

const { Deck } = await import(`../${FOLDER}/bin/deck.js`), { Stack } = await import(`../${FOLDER}/bin/stack.js`), { gateOf, isInside } = await import(`../${FOLDER}/bin/scenery.js`), { locate } = await import(`../${FOLDER}/bin/network.js`);
function show(rows, type = 0) {
  const { railway, n } = build(rows), cols = rows[0].length, deck = new Deck({ cols, rows: rows.length, type });
  deck.tiles = new Map(rows.flatMap((row, y) => [...row].flatMap((one, x) => (one === "#" ? [[x + y * cols, n(x, y)]] : []))));
  const drive = (from, to, light = "day", each = () => {}) => { for (let t = from; t <= to; t += 0.05) { railway.advance(T + t * 1000); each(deck.paint(railway, { light }, t), t); } };
  return { railway, deck, n, drive };
}

test("a stack turns, and what stands in front hides what is behind", () => {
  const stack = new Stack((u, v) => (Math.abs(v) < 2.5 && Math.abs(u) < 6 ? [u > 0 ? 200 : 100, 0, 0] : null), { reach: 7, height: 5 });
  const size = (view, i) => Math.max(...view.map((one) => one[i])) - Math.min(...view.map((one) => one[i])) + 1, [ahead, down] = [stack.view(0), stack.view(Math.PI / 2)];
  assert.deepEqual([size(ahead, 0), size(ahead, 1), size(down, 0), size(down, 1)], [11, 9, 5, 15]);
  assert.equal(new Set(down.map(([x, y]) => `${x},${y}`)).size, down.length);
  assert.equal(stack.view(Math.PI * 2), ahead);
});
test("the train is on the keys where it should be, and gone inside a tunnel", () => {
  const { deck, railway, drive } = show(["##...##"]);
  let shown = 0, hidden = 0;
  drive(0, 20, "day", () => { const cars = railway.cars(railway.trains[0]); if (cars.length) shown++; else hidden++; if (!cars.length && !deck.puffs.length) assert.ok(deck.shown); });
  assert.ok(shown > 100 && hidden > 10, `${shown} ${hidden}`);
});
test("a gate stands across the track, on every kind of tile and well inside the key", () => {
  for (const rows of [["##.##"], ["#", "#", ".", "#", "#"], [".#.#.", ".#.#."], ["##", "..", "##"], ["#"], ["#.#", "...", "#.#"]]) {
    const { net } = build(rows);
    for (const n of net.live) for (const side of net.sides(n)) if (net.links[n][side].keys) {
      const gate = gateOf(net, n, side), from = net.sides(n).find((one) => one !== side), length = net.length(n, from, side), r = net.radius(n, from, side), on = (s) => isInside(gate, ...locate(from, side, s, r));
      assert.ok(Math.hypot(gate.x, gate.y) < 13, JSON.stringify(gate));
      assert.ok(!on(0) && on(length), "from outside to inside");
      let changes = 0;
      for (let s = 1; s <= length; s++) changes += on(s) !== on(s - 1);
      assert.equal(changes, 1);
    }
  }
});
test("a station stands exactly as long as the train waits, on every kind of tile", () => {
  for (const rows of [["###", "#.#", "###"], ["##.##"], [".#.", "###", ".#."], ["#"], ["##", "..", "##"], ["#####", "..#.."]]) {
    const { deck, railway, drive } = show(rows), [train] = railway.trains, station = () => deck.scenery.things.filter(({ pixels }) => pixels === deck.scenery.kinds.station.view()).length;
    drive(0, 2);
    assert.equal(station(), 0);
    train.stands = true;
    drive(2.05, 2.1);
    assert.equal(station(), 0, "still braking");
    drive(2.15, 4);
    assert.equal(station(), railway.cars(train).length ? 1 : 0, rows.join(" "));
    train.stands = false;
    drive(4.05, 4.3);
    assert.equal(station(), 0);
  }
});
test("nothing to see, nothing to paint", () => {
  const { deck, railway, drive } = show(["###", "#.#", "###"]);
  drive(0, 1);
  deck.tiles = new Map([...deck.tiles].filter(([i]) => railway.trainOn(deck.tiles.get(i)) !== railway.trains[0]).slice(0, 1));
  const painted = [];
  drive(1.05, 1.4, "day", (fresh) => painted.push(fresh));
  assert.ok(painted.slice(-2).every((one) => !one) || deck.puffs.length);
});
test("night is darker, but the windows shine", () => {
  const bright = (light) => { const { deck, drive } = show(["###", "#.#", "###"]); drive(0, 3, light); const { data } = deck.scenery.pixels; let sum = 0, windows = 0; for (let i = 0; i < data.length; i += 4) { sum += data[i + 1]; if (data[i] === 255 && data[i + 1] === 222 && data[i + 2] === 132) windows++; } return [sum, windows]; };
  const [day, night] = [bright("day"), bright("night")];
  assert.ok(night[0] < day[0] * 0.6 && night[1] > 5 && night[1] === day[1], JSON.stringify([day, night]));
});
test("large keys get a larger picture", () => {
  for (const [type, size] of [[0, 72], [2, 96]]) { const { deck, drive } = show(["##", "##"], type); drive(0, 0.2); assert.equal(deck.image(0).length, (size * 3 + 1) * size); }
});
