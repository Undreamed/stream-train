// Records the films in media/ for the README. Needs ffmpeg in the PATH.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { T, build } from "../tests/lay.js";
import { button } from "./button.js";
import { FOLDER, at } from "./folder.js";

const { Deck } = await import(`../${FOLDER}/bin/deck.js`), { GAP } = await import(`../${FOLDER}/bin/decks.js`);
const FPS = 20, KEY = 72, PITCH = KEY * (1 + GAP), EDGE = 24;
const corner = (x, y) => { const r = 9, dx = Math.max(r - x, x - (KEY - 1 - r), 0), dy = Math.max(r - y, y - (KEY - 1 - r), 0); return dx * dx + dy * dy > r * r; };

// rows: "#" is track, all others are keys the train passes below. ties: [[x, y], [x, y], connected?] where the user chose something else than usual.
// start(scene) prepares, each(scene, t) runs before every frame and returns the time of day, or null to end the film
async function record(name, rows, { ties = [], start = () => {}, each }) {
  const cols = rows[0].length, W = cols * PITCH - KEY * GAP + EDGE * 2, H = rows.length * PITCH - KEY * GAP + EDGE * 2;
  const { railway, n } = build(rows, { settings: { speed: "fast" } }), deck = new Deck({ cols, rows: rows.length, type: 0 });
  const spots = rows.flatMap((row, y) => [...row].map((one, x) => ({ i: x + y * cols, tile: one === "#" ? n(x, y) : null })));
  railway.tiles.forEach((tile, i) => (tile.id = `film${i}`));
  for (const [a, b, on] of ties) { const [one, two] = [a, b].map((spot) => railway.tiles[n(...spot)]); one.ties[two.id] = two.ties[one.id] = on; }
  railway.lay();
  deck.tiles = new Map(spots.filter(({ tile }) => tile !== null).map(({ i, tile }) => [i, tile]));
  const others = new Map(spots.filter(({ tile }) => tile === null).map(({ i }, number) => [i, button(number, KEY)])), scene = { railway, n, train: railway.trains[0] };
  start(scene);
  const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-c:v", "libwebp", "-lossless", "0", "-quality", "62", "-loop", "0", at(`media/${name}.webp`)], { stdio: ["pipe", "inherit", "inherit"] });
  let frame = 0;
  for (; ; frame++) {
    const t = frame / FPS;
    railway.advance(T + t * 1000);
    const light = each(scene, t);
    if (!light) break;
    deck.paint(railway, { light }, t);
    const picture = Buffer.alloc(W * H * 3, 26);
    for (const { i } of spots) {
      const raw = others.get(i) ?? deck.image(i);
      for (let y = 0; y < KEY; y++) for (let x = 0; x < KEY; x++) if (!corner(x, y)) { const to = ((EDGE + Math.floor(i / cols) * PITCH + y) * W + EDGE + (i % cols) * PITCH + x) * 3, from = y * (KEY * 3 + 1) + 1 + x * 3; raw.copy(picture, to, from, from + 3); }
    }
    if (!ffmpeg.stdin.write(picture)) await once(ffmpeg.stdin, "drain");
  }
  ffmpeg.stdin.end();
  await once(ffmpeg, "close");
  console.log(`${name}: ${(frame / FPS).toFixed(1)} seconds`);
}

const films = {
  // A round with a tunnel: the train stops at a signal, goes on, and night falls
  async demo() {
    let waited = 0;
    await record("demo", ["##.##", "#...#", "#####"], { each({ railway, n, train }, t) {
      if (t === 3) railway.operate(n(2, 2));
      if (train.stands && ++waited === FPS * 2) railway.operate(train.n);
      return t >= 25 ? null : t < 16 ? "day" : "night";
    } });
  },
  // Bends, a crossing and many tunnels, laid by the user. One lap from stop to stop, so it repeats without a jump
  async tour() {
    const stop = [2, 0];
    let away = false, waited = 0;
    await record("tour", [".####", "#.###", "##.#."], {
      ties: [[[2, 0], [2, 1], false], [[3, 0], [4, 0], false], [[2, 1], [3, 1], true], [[3, 1], [4, 1], true], [[3, 0], [3, 1], true], [[3, 1], [3, 2], true], [[4, 0], [4, 1], true]],
      start({ railway, n, train }) {
        Object.assign(train, railway.piece(n(...stop), 3), { v: 0, stands: false });
        train.s = train.length / 2;
        train.trail = railway.behind(train);
      },
      each({ railway, n, train }) {
        if (!away && !railway.trainOn(n(...stop))) { away = true; railway.operate(n(...stop)); }
        return away && train.stands && ++waited > FPS * 1.6 ? null : "day";
      },
    });
  },
};
const wanted = process.argv.slice(2);
await Promise.all(Object.entries(films).filter(([name]) => !wanted.length || wanted.includes(name)).map(([, film]) => film()));
