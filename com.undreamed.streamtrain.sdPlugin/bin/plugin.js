// Connects to Stream Deck and keeps everything running.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Deck } from "./deck.js";
import { png } from "./png.js";
import { followProfiles, readProfiles } from "./profiles.js";
import { Railway } from "./railway.js";
import { FIELDS, aboutUpdates, clean, textsFor } from "./settings.js";
import { Updates } from "./updates.js";

const { UUID, URL: HOME, Version } = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const FPS = { cozy: 20, slow: 15, fast: 30 }, CALM = 8, STANDS = 8, ELSEWHERE = 10; // frames per second: moving, reduced motion, only steam, and nothing to see here right now
const IN_FLIGHT = 2, LOST = 2000, RECOUNT = 60e3; // frames on the way before new ones are skipped, and when a reply counts as lost

const HOLD = 500, AGAIN = 900; // milliseconds until a press is a long one, and until it counts once more

const LOG = new URL("../logs/plugin.log", import.meta.url);
mkdirSync(new URL("./", LOG), { recursive: true });
writeFileSync(LOG, "");
const log = (...parts) => appendFileSync(LOG, `${new Date().toISOString()} ${parts.join(" ")}\n`);
process.on("uncaughtException", (error) => { log("error:", error.stack); process.exit(1); });

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^-+/, "")] = process.argv[i + 1];
const info = JSON.parse(args.info ?? "{}"), devices = new Map((info.devices ?? []).map((one) => [one.id, one]));
const socket = new WebSocket(`ws://127.0.0.1:${args.port}`), send = (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));

let saved = null, railway = null, updates = null, settings = clean();
const decks = new Map(), keys = new Map(); // device id -> { deck, keys, timer, waiting }, context -> { col, row, settings, home, last }
const pending = [];

const store = () => send({ event: "setGlobalSettings", context: args.pluginUUID, payload: Object.assign(saved, settings, { railway, updates }) });
const remember = (context, value) => { if (keys.has(context)) keys.get(context).settings = value; send({ event: "setSettings", context, payload: value }); };
const language = () => (settings.language === "auto" ? info.application?.language : settings.language);
const configure = () => { settings = clean(saved); railway.configure(settings); };

// --- Painting ---
function tick(home) {
  clearTimeout(home.timer);
  if (!home.keys.size) return;
  const start = performance.now(), { deck } = home;
  if (railway) {
    railway.advance(Date.now());
    const fresh = deck.sort(railway, remember);
    if (fresh) { if (fresh.length) store(); recount(fresh.length > 0); }
    paint(home, start);
  }
  const fps = deck.moving ? (settings.motion === "calm" ? CALM : FPS[settings.speed]) : deck.shown ? ELSEWHERE : STANDS;
  home.timer = setTimeout(tick, Math.max(4, 1000 / fps - (performance.now() - start)), home);
}
function paint(home, now) {
  const { deck } = home;
  if (home.waiting.length >= IN_FLIGHT) { if (now - home.waiting[0] < LOST) return; home.waiting.length = 0; }
  if (!deck.paint(railway, settings, now / 1000) && !home.stale) return;
  home.stale = false;
  let sent = false;
  for (const [context, key] of home.keys) {
    const i = key.col + key.row * deck.cols;
    if (!deck.tiles.has(i)) { home.stale = true; continue; }
    const raw = deck.image(i);
    if (key.last?.equals(raw)) continue;
    key.last = raw;
    sent = true;
    send({ event: "setImage", context, payload: { image: `data:image/png;base64,${png(raw, deck.size).toString("base64")}` } });
  }
  if (!sent) return;
  home.waiting.push(now);
  pending.push(home);
  send({ event: "getGlobalSettings", context: args.pluginUUID }); // its reply tells that everything before has been processed
}

// --- What the profile files know: deleted tiles and the order of the pages ---
let counted = 0;
async function recount(news) {
  if (!news && Date.now() - counted < RECOUNT) return;
  counted = Date.now();
  for (const pause of news ? [0, 700, 2500] : [0]) {
    await new Promise((done) => setTimeout(done, pause));
    const count = await readProfiles(UUID), copied = count ? railway.places.unshare(count) : [];
    for (const [context, id] of copied) remember(context, { tile: id });
    if (copied.length || (count && railway.places.recount(count))) { railway.lay(); store(); }
  }
}

// --- Settings page ---
let asking = null; // the page that is open: { action, context }
function answer({ action, context, payload }) {
  if (!railway) return;
  asking = { action, context };
  if (payload?.press === "reverse") {
    const { home, col, row } = keys.get(context) ?? {}, n = home?.deck.tiles.get(col + row * home.deck.cols);
    railway.advance(Date.now());
    if (n !== undefined && railway.reverse(n)) { store(); for (const one of decks.values()) tick(one); }
  }
  const changed = FIELDS.filter(({ id, choices }) => choices?.includes(payload?.set?.[id]));
  if (changed.length) {
    for (const { id } of changed) saved[id] = payload.set[id];
    configure();
    store();
    for (const home of decks.values()) tick(home);
  }
  if (payload?.press === "look") updates.look({ asked: true });
  else if (payload?.press === "install") updates.install();
  else if (payload?.press === "page") send({ event: "openUrl", payload: { url: updates.page } });
  else if (settings.lookup === "daily") updates.look();
  show();
}
function show() {
  if (!asking) return;
  const text = textsFor(language()), { banner, hint } = aboutUpdates(updates, language());
  send({ event: "sendToPropertyInspector", ...asking, payload: { page: {
    lang: language(), note: text.note, banner,
    fields: FIELDS.map(({ id, choices, button = false }) => ({ id, button, value: settings[id], label: text.fields[id], ...(id === "look" && { hint }), choices: choices?.map((one) => [one, text.choices[id][one]]) })),
  } } });
}

// --- Fingers: a short tap uses the railway and a long press builds, or the other way round. A short tap on the train always stops it or sends it on ---
// Returns whether holding on should do it again
function act({ home, col, row }, long) {
  const n = home.deck.tiles.get(col + row * home.deck.cols), swapped = settings.press === "build";
  if (!railway || n === undefined) return false;
  railway.advance(Date.now());
  const builds = long !== swapped && (long || !railway.trainOn(n)), done = builds ? railway.reshape(n) : railway.operate(n);
  if (done) store();
  for (const one of decks.values()) tick(one);
  return builds && done;
}

// --- Messages from Stream Deck ---
const placed = (home) => home.deck.watch.placed([...home.keys].map(([context, { col, row, settings: own }]) => ({ context, col, row, settings: own })));
const handlers = {
  didReceiveGlobalSettings({ payload }) {
    if (saved) return void pending.shift()?.waiting.shift();
    saved = { ...payload.settings };
    railway = new Railway(saved.railway);
    updates = new Updates({ url: HOME, version: Version, saved: saved.updates, changed: () => { store(); show(); }, ...(process.env.STREAMDECK_UPDATES === "none" && { fetch: async () => { throw new Error("switched off for tests"); } }) });
    configure();
    followProfiles(() => recount(true));
    for (const home of decks.values()) tick(home);
  },
  deviceDidConnect({ device, deviceInfo }) { devices.set(device, deviceInfo); },
  willAppear({ context, device, payload }) {
    if (!payload.coordinates) return; // inside a multi action
    const { type, size } = devices.get(device) ?? {}, { column: col, row } = payload.coordinates;
    if (!decks.has(device)) decks.set(device, { deck: new Deck({ cols: size?.columns ?? 5, rows: size?.rows ?? 3, type }), keys: new Map(), waiting: [], timer: null, stale: true });
    const home = decks.get(device), key = { col, row, settings: payload.settings ?? {}, home, last: null };
    keys.set(context, key);
    home.keys.set(context, key);
    home.stale = true;
    placed(home);
    if (home.keys.size === 1) { clearTimeout(home.timer); home.timer = setTimeout(tick, 30, home); }
  },
  willDisappear({ context }) {
    const key = keys.get(context);
    if (!key) return;
    clearTimeout(key.timer);
    keys.delete(context);
    key.home.keys.delete(context);
    if (key.home.keys.size) return placed(key.home);
    clearTimeout(key.home.timer);
    key.home.waiting.length = 0;
    key.home.deck.close();
  },
  keyDown({ context }) {
    const key = keys.get(context);
    if (!key) return;
    const long = () => { key.long = true; key.timer = act(key, true) ? setTimeout(long, AGAIN) : null; };
    clearTimeout(key.timer);
    Object.assign(key, { down: true, long: false, timer: setTimeout(long, HOLD) });
  },
  keyUp({ context }) {
    const key = keys.get(context);
    clearTimeout(key?.timer);
    if (key?.down && !key.long) act(key, false);
    if (key) key.down = false;
  },
  sendToPlugin: answer,
};
socket.addEventListener("open", () => {
  send({ event: args.registerEvent, uuid: args.pluginUUID });
  send({ event: "getGlobalSettings", context: args.pluginUUID });
  log("connected, Node", process.version);
});
socket.addEventListener("message", ({ data }) => { const message = JSON.parse(data); handlers[message.event]?.(message); });
socket.addEventListener("close", () => process.exit(0));
