// The page around the plugin's own code: track, trains and drawing all come from bin/.
import { DECKS, GAP } from "../com.undreamed.streamtrain.sdPlugin/bin/decks.js";
import { Deck } from "../com.undreamed.streamtrain.sdPlugin/bin/deck.js";
import { Railway } from "../com.undreamed.streamtrain.sdPlugin/bin/railway.js";

const TEXTS = {
  en: {
    intro: "A pixel-art model railway for your Stream Deck. Try it here, no Stream Deck needed.", get: "Get the plugin", other: "Deutsch", deck: "Deck", sizes: "Deck size", key: "Key", tools: "What to put on a key",
    track: "Track", button: "Button", remove: "Remove", touch: "Tap", shape: "Connect", reverse: "Turn train", empty: "empty", example: "Another example", clear: "Clear", night: "Night",
    start: "Pick something below, then tap or swipe over the keys.", go: "Tap the train, a switch or a piece of track. Connect changes where a track leads.",
    did: { stop: "The train stops.", go: "The train goes on.", switch: "Switch changed.", halt: "The train will stop here.", clear: "Signal taken away." },
    note: "Open ends find each other through tunnels. On a real deck the line can also run across several pages.",
  },
  de: {
    intro: "Eine Pixel-Modelleisenbahn für dein Stream Deck. Hier kannst du sie ausprobieren, auch ohne Stream Deck.", get: "Zum Plugin", other: "English", deck: "Deck", sizes: "Deckgröße", key: "Taste", tools: "Was auf eine Taste soll",
    track: "Gleis", button: "Taste", remove: "Wegnehmen", touch: "Antippen", shape: "Verbinden", reverse: "Zug wenden", empty: "leer", example: "Anderes Beispiel", clear: "Leeren", night: "Nacht",
    start: "Such dir unten etwas aus und tippe oder streiche über die Tasten.", go: "Tippe auf den Zug, eine Weiche oder ein Gleis. „Verbinden“ ändert, wohin ein Gleis führt.",
    did: { stop: "Der Zug hält an.", go: "Der Zug fährt weiter.", switch: "Weiche umgestellt.", halt: "Hier hält der Zug.", clear: "Signal weggenommen." },
    note: "Offene Enden finden sich durch Tunnel. Auf dem echten Deck kann die Strecke auch über mehrere Seiten führen.",
  },
};
const FPS = 20;
const EXAMPLES = { // # is track, o is another button
  standard: ["##o###ooo###o##", "######o#o######", "##oo#ooooo#oo##", "ooo##o#o#o##ooo"],
  mini: ["######", "#o##o#", "###o#o"],
  xl: ["###oo####oooooo##oooooo#########", "#########ooo#oo##ooo#oo#########", "####ooooooo#oo##o###oo#oo#oo####"],
};
const ICONS = [
  ["#3b5bdb", "M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4ZM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3"], ["#c2410c", "M8 5.5v13l10.5-6.5Z"], ["#a16207", "M9.5 17h5M10.5 20h3M12 4a5.5 5.5 0 0 0-3 10l.5 1h5l.5-1a5.5 5.5 0 0 0-3-10Z"],
  ["#7e22ce", "M4 7.5h11v9H4ZM15 11l5-3v8l-5-3"], ["#0f766e", "M4 6.5h5.5l2 2.5H20v9H4Z"], ["#be185d", "M9 17.5V6l9-2v11.5M9 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18 15.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"],
];

const $ = (id) => document.getElementById(id), still = matchMedia("(prefers-reduced-motion: reduce)");
let deck, keys = [], cols, rows, size, model = "standard"; // size: art pixels per key
let railway, kinds, ids, icons, said = null, example = -1, tool = "track", text = TEXTS.en;

// --- The deck ---
function setup(name) {
  model = name;
  ({ cols, rows } = DECKS[name]);
  deck = new Deck(DECKS[name]);
  size = deck.scenery.key;
  $("deck").style.cssText = `--cols: ${cols}; --gap: ${GAP}`;
  $("deck").replaceChildren();
  keys = Array.from({ length: cols * rows }, (_, i) => makeKey(i));
}
function makeKey(i) {
  const key = document.createElement("button"), canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  key.append(canvas);
  key.onclick = ({ detail }) => { if (!detail) use(i); }; // by keyboard, pointers are handled below
  $("deck").append(key);
  return { key, context: canvas.getContext("2d") };
}
function put(i, kind) {
  if (kinds[i] === kind && kind !== "button") return;
  kinds[i] = kind;
  ids[i] = null;
  if (kind === "button") icons[i] = ICONS[icons.next++ % ICONS.length];
}
function sort() {
  const laid = kinds.flatMap((kind, i) => (kind === "track" ? [{ context: `${i}`, id: ids[i], col: i % cols, row: Math.floor(i / cols) }] : []));
  const { at, fresh } = railway.places.arrange(laid, { cols: cols, stays: true, before: keys.map((_, i) => `${i}`) }), before = railway.trains.length;
  for (const [context, id] of fresh) ids[context] = id;
  deck.tiles = new Map(laid.map(({ context }) => [Number(context), at.get(context)]));
  railway.lay();
  if (still.matches && !before) for (const train of railway.trains) train.stands = true; // moves only when asked to
  keys.forEach(({ key, context }, i) => {
    const kind = kinds[i], icon = kind === "button" && icons[i];
    key.className = kind ?? "empty";
    key.style.background = icon ? icon[0] : "";
    key.querySelector("svg")?.remove();
    if (icon) key.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon[1]}"/></svg>`);
    if (kind !== "track") context.clearRect(0, 0, size, size);
  });
  deck.shown = false;
  label();
}
const label = () => {
  keys.forEach(({ key }, i) => key.setAttribute("aria-label", `${text.key} ${i + 1}: ${text[kinds[i] ?? "empty"]}`));
  $("status").textContent = !kinds.includes("track") ? text.start : said ? text.did[said] : text.go;
};
function use(i) {
  if (tool === "shape" && kinds[i] === "track") { railway.advance(Date.now()); railway.reshape(deck.tiles.get(i)); said = null; return label(); }
  if (tool === "shape" || tool === "touch" || (tool === "track" && kinds[i] === "track")) {
    if (deck.tiles.has(i)) { railway.advance(Date.now()); said = railway.operate(deck.tiles.get(i)); label(); }
    return;
  }
  put(i, tool === "remove" ? null : tool);
  sort();
}
function reset(layout = "") {
  deck.puffs = [];
  [railway, ids, kinds, icons, said] = [new Railway(), [], keys.map(() => null), { next: 0 }, null];
  railway.configure({});
  [...layout].slice(0, keys.length).forEach((one, i) => put(i, one === "#" ? "track" : "button"));
  sort();
}

// --- Pointers, also swiping over several keys ---
const fingers = new Map(); // pointer id -> { x, y, i: number of the key below, or -1 }
function move({ pointerId, clientX, clientY }) {
  const finger = fingers.get(pointerId) ?? { x: clientX, y: clientY }, { x, y } = finger, steps = Math.ceil(Math.hypot(clientX - x, clientY - y) / 20) || 1; // a fast finger must not skip keys
  fingers.set(pointerId, finger);
  for (let n = 1; n <= steps; n++) {
    const target = document.elementFromPoint(x + ((clientX - x) * n) / steps, y + ((clientY - y) * n) / steps), i = keys.findIndex(({ key }) => key.contains(target));
    if (i === finger.i) continue;
    const swiping = finger.i !== undefined;
    finger.i = i;
    if (i >= 0 && !(swiping && (kinds[i] === tool || tool === "shape"))) use(i); // swiping lays track, but does not tap what is there already
  }
  Object.assign(finger, { x: clientX, y: clientY });
}
$("deck").addEventListener("pointerdown", (event) => { if (event.button === 0) { event.target.releasePointerCapture?.(event.pointerId); move(event); } });
addEventListener("pointermove", (event) => { if (fingers.has(event.pointerId)) move(event); });
for (const name of ["pointerup", "pointercancel"]) addEventListener(name, ({ pointerId }) => fingers.delete(pointerId));

// --- Controls ---
function speak(lang) {
  text = TEXTS[lang];
  document.documentElement.lang = lang;
  for (const part of document.querySelectorAll("[data-text]")) part.textContent = text[part.dataset.text];
  $("deck").setAttribute("aria-label", text.deck);
  $("tools").setAttribute("aria-label", text.tools);
  $("sizes").setAttribute("aria-label", text.sizes);
  label();
}
$("language").onclick = () => { const lang = text === TEXTS.en ? "de" : "en"; history.replaceState(null, "", lang === "en" ? location.pathname : `#${lang}`); speak(lang); };
const choose = (value) => { tool = value; document.querySelector(`input[value=${value}]`).checked = true; };
$("tools").onchange = ({ target }) => choose(target.value);
const show = () => { example = (example + 1) % EXAMPLES[model].length; reset(EXAMPLES[model][example]); choose("touch"); };
for (const [name, { name: title, cols: wide, rows: high }] of Object.entries(DECKS)) $("sizes").insertAdjacentHTML("beforeend", `<label><input type="radio" name="size" value="${name}"${name === model ? " checked" : ""}><span>${title} ${wide} × ${high}</span></label>`);
$("sizes").onchange = ({ target }) => { setup(target.value); example = -1; show(); };
$("example").onclick = show;
$("reverse").onclick = () => { railway.advance(Date.now()); for (const { n } of [...railway.trains]) railway.reverse(n); };
$("clear").onclick = () => { reset(); choose("track"); };

// --- Painting ---
let before = 0;
function frame(time) {
  requestAnimationFrame(frame);
  if (time - before < 1000 / FPS - 2) return;
  before = time;
  railway.advance(Date.now());
  if (!deck.tiles.size || !deck.paint(railway, { light: $("night").checked ? "night" : "day" }, time / 1000)) return;
  const { pixels, pitch } = deck.scenery, picture = new ImageData(pixels.data, pixels.w, pixels.h);
  for (const i of deck.tiles.keys()) { const x = (i % cols) * pitch, y = Math.floor(i / cols) * pitch; keys[i].context.putImageData(picture, -x, -y, x, y, size, size); }
}
setup(model);
show();
speak(location.hash === "#de" ? "de" : "en");
requestAnimationFrame(frame);
