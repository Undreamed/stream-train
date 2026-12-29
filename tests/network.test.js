import assert from "node:assert/strict";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";
import { build } from "./lay.js";

const { CELL, locate } = await import(`../${FOLDER}/bin/network.js`), [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3];
const whole = ({ net }) => new Set(net.live.map((n) => net.part[n])).size;

test("tiles that touch connect: a round without any tunnel", () => {
  const { net, sides, link } = build(["###", "#.#", "###"]);
  assert.deepEqual([sides(0, 0), sides(1, 0), sides(2, 2)], [[RIGHT, DOWN], [RIGHT, LEFT], [UP, LEFT]]);
  assert.equal(link(0, 0, RIGHT).to, "1,0");
  assert.ok(net.links.flat().every((one) => !one?.keys));
});
test("an open end looks straight ahead first, even if something else is closer", () => {
  const { link } = build(["##..#", ".....", ".#..."]);
  assert.deepEqual(link(1, 0, RIGHT), { to: "4,0", side: LEFT, keys: 2 });
});
test("nothing ahead: around the corner, then anywhere on the page", () => {
  const corner = build(["##...", ".....", ".#..."]);
  assert.deepEqual(corner.link(1, 0, DOWN), { to: "1,2", side: UP, keys: 1 });
  const astray = build(["##...", "...##"]);
  assert.deepEqual([astray.link(1, 0, RIGHT).to, astray.link(0, 0, LEFT).to].sort(), ["3,1", "4,1"]);
  assert.equal(whole(astray), 1);
});
test("alone: a line leads to its own other end, a single tile to itself", () => {
  const line = build(["###"]);
  assert.deepEqual(line.link(2, 0, RIGHT), { to: "0,0", side: LEFT, keys: 2 });
  assert.deepEqual(build([".#."]).link(1, 0, RIGHT), { to: "1,0", side: LEFT, keys: 2 });
});
test("an odd end turns around below ground", () => {
  const { net, link } = build(["#####", "#...#", "#####", "..#.."]);
  assert.deepEqual(link(2, 3, DOWN), { to: "2,3", side: DOWN, keys: 2 });
  assert.equal(whole({ net }), 1);
});
test("pages: neighbors connect directly, others by tunnel, and only within one profile", () => {
  const { net, link } = build(["...##", "##...", ".....", ".#.#."].map((row) => [row]), { books: ["A", "A", "A", "B"] });
  assert.deepEqual(link("0:4", 0, RIGHT), { to: "1:0,0", side: LEFT, keys: 0 });
  assert.equal(link("1:1", 0, RIGHT).to, "0:3,0");
  assert.equal(whole({ net }), 2);
  const far = build([["..##."], ["....."], [".##.."]], { books: ["A", null, "A"] });
  assert.deepEqual([far.link("0:3", 0, RIGHT).to, far.link("0:3", 0, RIGHT).keys], ["2:1,0", 7]);
  const single = build([["...##"], ["##..."]], { books: ["A", "A"], single: true });
  assert.equal(whole(single), 2);
  assert.equal(single.link("0:4", 0, RIGHT).to, "0:3,0");
});
test("switches: straight on or into the branch, and from the branch to either side", () => {
  const { net, n } = build(["###", ".#.", ".#."]), at = n(1, 0);
  assert.ok(net.isSwitch(at) && net.stem(at) === DOWN);
  assert.deepEqual([RIGHT, LEFT, DOWN].map((side) => net.exit(at, side)), [LEFT, RIGHT, RIGHT]);
  net.tiles[at].turn = true;
  assert.deepEqual([RIGHT, LEFT, DOWN].map((side) => net.exit(at, side)), [DOWN, DOWN, LEFT]);
  const cross = build([".#.", "###", ".#."]);
  assert.deepEqual([0, 1, 2, 3].map((side) => cross.net.exit(cross.n(1, 1), side)), [2, 3, 0, 1]);
});
test("whatever is laid, every side has a partner that points back, and there is always a way on", () => {
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 400; round++) {
    const pages = Array.from({ length: 1 + (round % 3) }, () => Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => (chance() < 0.15 + (round % 8) / 10 ? "#" : ".")).join("")));
    const { net } = build(pages, { books: pages.map(() => (round % 5 ? "A" : null)), single: round % 7 === 0 });
    for (const n of net.live) {
      const sides = net.sides(n);
      assert.ok(sides.length >= 2, pages.join(" "));
      for (const side of sides) {
        const { to, side: other } = net.links[n][side], out = net.exit(n, side);
        assert.deepEqual([net.links[to][other].to, net.links[to][other].side], [n, side]);
        assert.ok(out !== side && sides.includes(out));
      }
    }
  }
});
test("the way over a tile has no jumps, and is as long as it says", () => {
  for (const r of [14, 20]) for (let from = 0; from < 4; from++) for (let to = 0; to < 4; to++) if (from !== to) {
    const length = (to + 2) % 4 === from ? CELL : 2 * (24 - r) + (Math.PI / 2) * r, points = Array.from({ length: 201 }, (_, i) => locate(from, to, (length * i) / 200, r));
    for (let i = 1; i <= 200; i++) {
      const [[x, y, a], [x2, y2, a2]] = [points[i - 1], points[i]], step = Math.hypot(x2 - x, y2 - y);
      assert.ok(Math.abs(step - length / 200) < 0.01, `${from} ${to}: step ${step}`);
      assert.ok(Math.cos(a2 - a) > 0.99 && Math.cos(Math.atan2(y2 - y, x2 - x) - a2) > 0.99, "faces where it goes");
    }
  }
});
