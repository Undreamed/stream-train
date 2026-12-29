import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { FOLDER, UUID } from "../tools/folder.js";
import { fakeDeck, wait } from "./fake-deck.js";

const { FIELDS, textsFor } = await import(`../${FOLDER}/bin/settings.js`);
const open = async (options) => { const deck = await fakeDeck(options); return { deck, [Symbol.asyncDispose]: () => deck.stop() }; };
const day = { light: "day" }, ROUND = ["0,0", "1,0", "2,0", "2,1", "2,2", "1,2", "0,2", "0,1"], trains = (deck) => deck.saved.railway.trains;

test("both languages have the same texts, and every choice has a name", () => {
  const shape = (value) => (value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, shape(one)])) : typeof value);
  assert.deepEqual(shape(textsFor("de")), shape(textsFor("en")));
  for (const { id, choices = [] } of FIELDS) for (const name of [textsFor("en").fields[id], ...choices.map((one) => textsFor("en").choices[id][one])]) assert.ok(name, id);
});
describe("plugin", { concurrency: 4 }, () => {
  test("a round: all keys painted, the train moves, and hidden tiles cost nothing", async () => {
    await using one = await open({ settings: day }); const { deck } = one;
    deck.show(...ROUND);
    await deck.until(() => deck.images.size === 8, "all keys");
    assert.equal(trains(deck).length, 1);
    assert.ok(ROUND.every((spot) => deck.kept.get(spot).tile));
    const { sent } = deck;
    await wait(1500);
    assert.ok(deck.sent > sent + 15, `only ${deck.sent - sent} pictures`);
    deck.hide(...ROUND);
    await wait(200);
    const quiet = deck.sent;
    await wait(600);
    assert.equal(deck.sent, quiet);
  });
  test("only keys near the train are sent", async () => {
    await using one = await open({ settings: day }); const { deck } = one;
    deck.show(...ROUND);
    await deck.until(() => deck.images.size === 8);
    await wait(400);
    const before = new Map(deck.images);
    await wait(400);
    assert.ok(ROUND.filter((spot) => deck.images.get(spot) !== before.get(spot)).length <= 5);
  });
  test("taps: the train stops, and a signal is shown and remembered", async () => {
    await using one = await open({ settings: day }); const { deck } = one;
    deck.show(...ROUND);
    await deck.until(() => deck.images.size === 8);
    await wait(300);
    const at = () => deck.saved.railway.tiles.findIndex(({ id }) => id === trains(deck)[0].tile);
    deck.press(ROUND[at()]);
    await deck.until(() => trains(deck)[0].stands, "the train to stop");
    const free = ROUND[(at() + 4) % 8], picture = deck.images.get(free);
    deck.press(free);
    await deck.until(() => deck.images.get(free) !== picture, "the signal");
    assert.ok(deck.saved.railway.tiles.some(({ halt }) => halt) && !trains(deck)[0].stands);
  });
  test("holding changes the connections, again and again, and the setting swaps tapping and holding", async () => {
    await using one = await open({ settings: day }); const { deck } = one, ties = () => JSON.stringify(deck.saved.railway.tiles.map((tile) => [tile.ties, tile.toe]));
    const block = ["0,0", "1,0", "2,0", "0,1", "1,1", "2,1"];
    deck.show(...block);
    await deck.until(() => deck.images.size === 6);
    await wait(300);
    const before = ties();
    deck.press("1,0");
    await wait(200);
    assert.equal(ties(), before);
    deck.down("1,0");
    await deck.until(() => ties() !== before, "the first change");
    const first = ties();
    await deck.until(() => ties() !== first, "the second change");
    deck.up("1,0");
    const second = ties();
    await wait(1100);
    assert.equal(ties(), second, "goes on after letting go");
    await deck.page({ set: { press: "build" } });
    for (const spot of block) if (ties() === second) { deck.press(spot); await wait(150); } // the train covers some of them, there a tap is for the train
    assert.notEqual(ties(), second, "no change by tapping");
    const third = ties(), state = () => JSON.stringify([deck.saved.railway.tiles.map(({ halt, turn }) => [halt, turn]), trains(deck).map(({ stands }) => stands)]), was = state();
    deck.down("1,0");
    await deck.until(() => state() !== was, "using it by holding");
    const used = state();
    await wait(1100);
    deck.up("1,0");
    await wait(150);
    assert.deepEqual([ties(), state()], [third, used]);
  });
  test("the button turns only the train on the railway of its tile", async () => {
    await using one = await open({ settings: { ...day, pages: "one" } }); const { deck } = one;
    deck.show("0,0", "1,0", "0,1", "1,1");
    await deck.until(() => deck.images.size === 4);
    await wait(300);
    deck.press("0,0");
    await wait(200);
    const way = () => JSON.stringify(trains(deck).map(({ tile, from, to }) => [tile, from, to])), before = way();
    await deck.page({ press: "reverse" }, "somewhere else");
    await wait(150);
    assert.equal(way(), before);
    assert.equal((await deck.page({ press: "reverse" }, "0,0")).fields.find(({ id }) => id === "reverse").label, textsFor("en").fields.reverse);
    await deck.until(() => way() !== before, "the turn");
    assert.ok(!Object.hasOwn(deck.saved, "reverse"));
  });
  test("while tapping builds, a short tap on the waiting train still sends it on, and next to it changes the track", async () => {
    let saved, kept;
    { await using one = await open({ settings: day }); const { deck } = one; deck.show(...ROUND); await deck.until(() => deck.images.size === 8); await wait(300); saved = structuredClone(deck.saved); kept = new Map(deck.kept); }
    Object.assign(saved, { press: "build" });
    Object.assign(saved.railway.trains[0], { stands: true, s: 20 });
    await using two = await open({ settings: saved }); const { deck } = two, ties = () => JSON.stringify(deck.saved.railway.tiles.map((tile) => tile.ties)), spot = (id) => { const { col, row } = deck.saved.railway.tiles.find((tile) => tile.id === id); return `${col},${row}`; };
    for (const [at, value] of kept) deck.kept.set(at, value);
    deck.show(...ROUND);
    await deck.until(() => deck.images.size === 8);
    await wait(300);
    const here = spot(trains(deck)[0].tile), before = ties();
    assert.ok(trains(deck)[0].stands);
    deck.press(here);
    await deck.until(() => !trains(deck)[0].stands, "the train to go");
    assert.equal(ties(), before);
    deck.press(ROUND[(ROUND.indexOf(here) + 4) % 8]);
    await deck.until(() => ties() !== before, "another connection");
  });
  test("updates: a button looks at once, the page says how it went, and the release page opens in the browser", async () => {
    await using one = await open({ settings: day }); const { deck } = one, hint = (page) => page.fields.find(({ id }) => id === "look").hint;
    deck.show("0,0");
    await deck.until(() => deck.images.size === 1);
    assert.match(hint(await deck.page({ look: true })), /^(Version|Looking)/);
    await deck.page({ press: "look" });
    await wait(200);
    assert.equal(hint(await deck.page({ look: true })), textsFor("en").update.failed);
    assert.ok(deck.saved.updates.at > 0);
    await deck.page({ press: "page" });
    await deck.until(() => deck.opened.length === 1, "the browser");
    assert.equal(deck.opened[0], "https://github.com/Undreamed/stream-train/releases/latest");
  });
  test("a restart and a page flip forget nothing", async () => {
    let saved, kept;
    { await using one = await open({ settings: day }); const { deck } = one; deck.show(...ROUND, "1,1"); await deck.until(() => deck.saved.railway?.tiles.length === 9); await wait(300); deck.press("1,0"); await wait(200); saved = structuredClone(deck.saved); kept = new Map(deck.kept); }
    await using two = await open({ settings: saved }); const { deck } = two;
    for (const [spot, value] of kept) deck.kept.set(spot, value);
    deck.show(...ROUND, "1,1");
    await deck.until(() => deck.images.size === 9);
    deck.hide(...ROUND, "1,1");
    deck.show("next:0,0");
    await deck.until(() => deck.images.has("next:0,0"), "the other page");
    deck.hide("next:0,0");
    deck.show(...ROUND, "1,1");
    await wait(500);
    const { tiles } = deck.saved.railway;
    assert.deepEqual([tiles.length, tiles.filter(({ gone }) => gone).length], [10, 0]);
    assert.deepEqual(tiles.slice(0, 9).map(({ id, turn }) => [id, turn]), saved.railway.tiles.map(({ id, turn }) => [id, turn]));
  });
  test("a copied page gets its own track and train, both pages keep their connections", async () => {
    const files = mkdtempSync(join(tmpdir(), "train-")), root = join(files, "ProfilesV3", "A.sdProfile"), write = (name, value) => { mkdirSync(join(root, name), { recursive: true }); writeFileSync(join(root, name, "manifest.json"), JSON.stringify(value)); };
    write(".", { Pages: { Current: "one", Pages: ["one", "two"] } });
    try {
      await using one = await open({ settings: day, env: { STREAMDECK_FILES: files } }); const { deck } = one, block = ["0,0", "1,0", "0,1", "1,1"], live = () => deck.saved.railway.tiles.filter(({ gone }) => !gone);
      const page = (name) => write(`Profiles/${name}`, { Controllers: [{ Type: "Keypad", Actions: Object.fromEntries(block.map((spot) => [spot, { UUID: `${UUID}.track`, Settings: deck.kept.get(name === "one" ? spot : `two:${spot}`) }])) }] });
      deck.show(...block);
      await deck.until(() => deck.kept.size === 4);
      for (const spot of block) deck.kept.set(`two:${spot}`, deck.kept.get(spot));
      page("one"); page("two");
      deck.hide(...block);
      deck.show(...block.map((spot) => `two:${spot}`));
      await deck.until(() => { page("two"); return block.every((spot) => deck.kept.get(`two:${spot}`).tile !== deck.kept.get(spot).tile); }, "new ids");
      page("two");
      await deck.until(() => live().length === 8 && new Set(live().map((tile) => tile.page)).size === 2 && trains(deck).length === 2, "two pages with a train each");
    } finally { rmSync(files, { recursive: true, force: true }); }
  });
  test("settings: checked, saved and effective at once", async () => {
    await using one = await open({ settings: day }); const { deck } = one;
    deck.show("0,0", "4,2");
    await deck.until(() => deck.images.size === 2);
    const before = deck.images.get("4,2"), page = await deck.page({ set: { light: "night", speed: "warp", unknown: 1, tunnel: "real" } });
    assert.deepEqual(["light", "speed", "tunnel"].map((id) => page.fields.find((field) => field.id === id).value), ["night", "cozy", "real"]);
    await deck.until(() => deck.images.get("4,2") !== before, "night");
    assert.ok(deck.saved.tunnel === "real" && !Object.hasOwn(deck.saved, "unknown"));
    assert.equal((await deck.page({ set: { language: "de" } })).fields.find(({ id }) => id === "speed").label, "Tempo");
  });
  for (const [cols, rows, type] of [[3, 2, 1], [4, 2, 7], [8, 4, 2], [9, 4, 13]]) test(`a whole deck of ${cols} x ${rows}`, async () => {
    await using one = await open({ cols, rows, type }); const { deck } = one, all = Array.from({ length: cols * rows }, (_, i) => `${i % cols},${Math.floor(i / cols)}`);
    deck.show(...all);
    await deck.until(() => deck.images.size === all.length);
    for (const spot of all) deck.press(spot);
    await wait(500);
    assert.ok(deck.alive);
  });
});
