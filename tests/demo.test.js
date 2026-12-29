import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("everything the demo page loads runs in a browser", () => {
  const seen = new Set(), follow = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, path] of readFileSync(url, "utf8").matchAll(/^import .*?"(.+?)";/gm)) { assert.ok(path.startsWith("."), `${url.pathname} needs ${path}`); follow(new URL(path, url)); }
  };
  follow(new URL("../demo/demo.js", import.meta.url));
  assert.ok(seen.size > 2);
  assert.ok([...seen].some((one) => one.endsWith("/bin/decks.js")), "deck sizes and the gap between keys come from the plugin, or moving things jump");
});
