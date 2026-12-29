// The standard Stream Decks, and how a picture spreads over their keys. Models with dials, touch keys or screens are left out, their plain keys work as well.
export const DECKS = {
  standard: { name: "Standard", type: 0, cols: 5, rows: 3 },
  mini: { name: "Mini", type: 1, cols: 3, rows: 2 },
  xl: { name: "XL", type: 2, cols: 8, rows: 4 },
};
// The strip between two keys as a share of a key. It hides part of a picture that goes across the keys. Whatever shows a deck, such as the demo page
// and the film, has to leave exactly this much room, otherwise things seem to jump or to wait between two keys.
export const GAP = 1 / 3;
const LARGE = new Set([2, 7, 9, 13]);
export const isLarge = (type) => LARGE.has(type); // 96 pixel keys, all others get 72
