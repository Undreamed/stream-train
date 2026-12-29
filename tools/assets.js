// Draws the plugin's icons with its own scenery.
import { writeFileSync } from "node:fs";
import { build } from "../tests/lay.js";
import { FOLDER, at } from "./folder.js";

const { Scenery } = await import(`../${FOLDER}/bin/scenery.js`), { png } = await import(`../${FOLDER}/bin/png.js`);
const { net, n } = build(["###"]), middle = n(1, 0);
net.tiles.forEach((tile, i) => (tile.id = `icon${i}`));
function picture(name, scale, train) {
  const scenery = new Scenery({ cols: 1, rows: 1 });
  scenery.lay(net, new Map([[0, middle]]));
  scenery.render(train ? [{ car: 0, i: 0, from: 3, to: 1, s: 27, r: 20, tunnels: [] }, { car: 1, i: 0, from: 3, to: 1, s: 7, r: 20, tunnels: [] }] : [], train ? [[-1, 1.5, 0.85], [-5, 2.4, 0.6]].map(([x, size, alpha], i) => ({ x: 25 + x, y: 4 - i * 2, size, alpha })) : [], 12);
  writeFileSync(at(`${FOLDER}/imgs/${name}.png`), png(scenery.pixels.cut(0, 0, 36, scale), 36 * scale));
}
picture("track", 2, false);
picture("track@2x", 4, false);
picture("plugin", 7, true);
picture("plugin@2x", 14, true);
writeFileSync(at(`${FOLDER}/imgs/icon.svg`), '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 21M16 3l4 18M7.4 6h9.2M6.4 10.500h11.200M5.400 15h13.200M4.500 19h15"/></svg>\n');
