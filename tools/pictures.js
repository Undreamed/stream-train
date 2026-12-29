// Draws a sample deck in several situations: node tools/pictures.js [folder]. For looking at it, nothing in the plugin needs this.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FOLDER, at } from "./folder.js";

const bin = `../${FOLDER}/bin`, { Deck } = await import(`${bin}/deck.js`), { Railway } = await import(`${bin}/railway.js`), { png } = await import(`${bin}/png.js`);
const folder = process.argv[2] ?? at("pictures"), SCALE = 4, EDGE = 12, T = new Date(2027, 0, 10, 12).getTime();
mkdirSync(folder, { recursive: true });

// rows: "#" is track. prepare(railway) may set switches and signals. seconds: how long to drive first
export function scene(name, rows, seconds, { light = "day", prepare = () => {}, type = 0 } = {}) {
  const cols = rows[0].length, deck = new Deck({ cols, rows: rows.length, type }), railway = new Railway(null, T), { scenery } = deck;
  const keys = rows.flatMap((row, y) => [...row].flatMap((one, x) => (one === "#" ? [{ context: `${x},${y}`, id: null, col: x, row: y }] : [])));
  const { at: found } = railway.places.arrange(keys, { cols, now: T });
  railway.tiles.forEach((tile, n) => (tile.id = `sample${n}`));
  railway.configure({ speed: "cozy", tunnel: "fitting", pages: "all" }, T);
  deck.tiles = new Map(keys.map(({ context, col, row }) => [col + row * cols, found.get(context)]));
  prepare(railway);
  for (let t = 0; t <= seconds; t += 0.05) { railway.advance(T + t * 1000); deck.paint(railway, { light }, t); }
  const W = (scenery.w + EDGE * 2) * SCALE, H = (scenery.h + EDGE * 2) * SCALE, raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = Math.floor(x / SCALE) - EDGE, py = Math.floor(y / SCALE) - EDGE, col = Math.floor(px / scenery.pitch), row = Math.floor(py / scenery.pitch), u = px - col * scenery.pitch, v = py - row * scenery.pitch, last = scenery.key - 1;
    const inside = col >= 0 && row >= 0 && col < cols && row < rows.length && u <= last && v <= last && Math.min(u, last - u) + Math.min(v, last - v) > 2, to = y * (W * 3 + 1) + 1 + x * 3;
    if (inside && deck.tiles.has(col + row * cols)) raw.set(scenery.pixels.data.subarray((py * scenery.w + px) * 4, (py * scenery.w + px) * 4 + 3), to); else raw.fill(inside ? 9 : 34, to, to + 3);
  }
  writeFileSync(join(folder, `${name}.png`), png(raw, W));
  return railway;
}
if (process.argv[1]?.endsWith("pictures.js")) {
  scene("1-round", ["#####", "#...#", "#####"], 5.5);
  scene("2-tunnel", ["##.##", "#...#", "##.##"], 3.2);
  scene("0-side-by-side", ["#####", "#####"], 4);
  for (let i = 1; i < 7; i++) scene(`s${i}`, ["###", ".#."], 0.1, { prepare: (railway) => { for (let k = 0; k < i; k++) railway.reshape(1); } });
  scene("3-switch", ["#####", "#.#.#", "#####"], 4, { prepare: (railway) => { railway.tiles[2].turn = true; for (const n of [3, 6, 9]) railway.tiles[n].halt = true; } });
  scene("4-night", ["##.##", "#...#", "##.##"], 4.2, { light: "night" });
  scene("5-ends", [".#...", ".#.##", "....."], 2.5);
  for (const [name, seconds] of [["6-up", 7.5], ["7-down", 14], ["8-left", 17.5]]) scene(name, ["###", "#.#", "#.#", "###"], seconds);
  scene("10-xl", ["##..#.##", "#...#..#", ".#.....#", "#####.##"], 6, { type: 2 });
  scene("11-bends", [".#.#.", ".#.#.", ".#.#."], 9.5);
  scene("12-bends-up", ["##.##", ".....", "##.##"], 5);
  scene("9-column", ["#.#", "...", "#.#"], 3);
}
