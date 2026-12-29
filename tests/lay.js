// Lays track from a drawing: "#" is track. One page is a list of rows, several pages are a list of such lists.
import { FOLDER } from "../tools/folder.js";

const bin = `../${FOLDER}/bin`, { Railway } = await import(`${bin}/railway.js`);
export const T = new Date(2027, 0, 10, 12).getTime();

// books: which profile each page belongs to, null if that is unknown
export function build(drawing, { books = [], single = false, settings = {} } = {}) {
  const pages = Array.isArray(drawing[0]) ? drawing : [drawing], railway = new Railway(null, T), { places } = railway, spots = new Map(), order = {};
  pages.forEach((rows, p) => {
    const keys = rows.flatMap((row, y) => [...row].flatMap((one, x) => (one === "#" ? [{ context: `${p}:${x},${y}`, id: null, col: x, row: y }] : [])));
    if (keys.length) { const { at, fresh } = places.arrange(keys, { cols: rows[0].length, now: T }); for (const [context, n] of at) spots.set(context, n); if (books[p]) (order[books[p]] ??= [])[p] = fresh.map(([, id]) => id); }
    else if (books[p] || Object.keys(order).length) for (const list of Object.values(order)) list[p] ??= [];
  });
  if (books.some(Boolean)) {
    places.shown.set("test", places.tiles);
    places.recount({ ids: new Set(places.tiles.map(({ id }) => id)), order: Object.values(order).map((list) => Array.from(list, (one) => one ?? [])) }, T);
  }
  railway.configure({ speed: "cozy", tunnel: "fitting", pages: single ? "one" : "all", ...settings }, T);
  const { net } = railway, names = new Map([...spots].map(([context, n]) => [n, pages.length > 1 ? context : context.slice(2)]));
  const n = (x, y) => spots.get(`${x}`.includes(":") ? `${x},${y}` : `0:${x},${y}`);
  return { railway, net, n, name: (one) => names.get(one), sides: (x, y) => net.sides(n(x, y)), link(x, y, side) { const one = net.links[n(x, y)][side]; return one && { ...one, to: names.get(one.to) }; } };
}
