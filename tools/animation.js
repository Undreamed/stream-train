// Records media/demo.webp for the README. Needs ffmpeg in the PATH.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { T, build } from "../tests/lay.js";
import { button } from "./button.js";
import { FOLDER, at } from "./folder.js";

const { Deck } = await import(`../${FOLDER}/bin/deck.js`), { GAP } = await import(`../${FOLDER}/bin/decks.js`);
const ROWS = ["##.##", "#...#", "#####"], NIGHT = 16; // the last round is by night
const FPS = 20, COLS = 5, KEY = 72, PITCH = KEY * (1 + GAP), EDGE = 24, W = COLS * PITCH - KEY * GAP + EDGE * 2, H = ROWS.length * PITCH - KEY * GAP + EDGE * 2;
const { railway, n } = build(ROWS, { settings: { speed: "fast" } }), deck = new Deck({ cols: COLS, rows: ROWS.length, type: 0 }), [train] = railway.trains;
railway.tiles.forEach((tile, i) => (tile.id = `film${i}`));
deck.tiles = new Map(ROWS.flatMap((row, y) => [...row].flatMap((one, x) => (one === "#" ? [[x + y * COLS, n(x, y)]] : []))));
const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-c:v", "libwebp", "-lossless", "0", "-quality", "62", "-loop", "0", at("media/demo.webp")], { stdio: ["pipe", "inherit", "inherit"] });
const corner = (x, y) => { const r = 9, dx = Math.max(r - x, x - (KEY - 1 - r), 0), dy = Math.max(r - y, y - (KEY - 1 - r), 0); return dx * dx + dy * dy > r * r; };
const halt = n(2, 2), others = new Map(ROWS.flatMap((row, y) => [...row].flatMap((one, x) => (one === "#" ? [] : [x + y * COLS]))).map((i, number) => [i, button(number, KEY)])); // the train passes below them
let waited = 0;
for (let frame = 0; frame < 25 * FPS; frame++) {
  const t = frame / FPS;
  railway.advance(T + t * 1000);
  if (frame === FPS * 3) railway.operate(halt);
  if (train.stands && ++waited === FPS * 2) railway.operate(train.n);
  deck.paint(railway, { light: t < NIGHT ? "day" : "night" }, t);
  const picture = Buffer.alloc(W * H * 3, 26);
  for (let i = 0; i < COLS * ROWS.length; i++) {
    const raw = others.get(i) ?? deck.image(i);
    for (let y = 0; y < KEY; y++) for (let x = 0; x < KEY; x++) if (!corner(x, y)) { const to = ((EDGE + Math.floor(i / COLS) * PITCH + y) * W + EDGE + (i % COLS) * PITCH + x) * 3, from = y * (KEY * 3 + 1) + 1 + x * 3; raw.copy(picture, to, from, from + 3); }
  }
  if (!ffmpeg.stdin.write(picture)) await once(ffmpeg.stdin, "drain");
}
ffmpeg.stdin.end();
await once(ffmpeg, "close");
