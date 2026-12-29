// Things with height for a slightly tilted view from above. A thing is a pile of pixel layers, each drawn one pixel further up than the one below.
// The ground stays flat, so tracks still fit together, and because every layer simply turns, one description is enough for all directions.
const TURNS = 48; // directions a thing can face

// look(u, v, z) -> color, or null for nothing. u points forward, v to the right, z up. k: size, 1 is normal.
// A color may have a fourth value, which makes it shine in the dark.
export class Stack {
  constructor(look, { reach, height, k = 1 }) { Object.assign(this, { look, reach, height, k, views: new Map() }); }
  // Returns the visible pixels as [x, y, color, ground y], from back to front
  view(angle = 0) {
    const turn = ((Math.round((angle / Math.PI / 2) * TURNS) % TURNS) + TURNS) % TURNS;
    if (this.views.has(turn)) return this.views.get(turn);
    const { look, reach, height, k } = this, a = (turn / TURNS) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), size = Math.ceil(reach * k), top = new Map();
    for (let z = 0; z < height * k; z++) for (let y = -size; y <= size; y++) for (let x = -size; x <= size; x++) {
      const color = look((x * c + y * s) / k, (y * c - x * s) / k, z / k), spot = `${x},${y - z}`, old = top.get(spot);
      if (color && !(old?.[3] > y)) top.set(spot, [x, y - z, color, y]); // whatever stands further in front hides the rest
    }
    this.views.set(turn, [...top.values()]);
    return this.views.get(turn);
  }
}
