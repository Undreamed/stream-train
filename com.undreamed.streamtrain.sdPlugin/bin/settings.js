// What can be chosen, and every text on the settings page. The page itself knows neither. The first choice is the default.
export const FIELDS = [
  { id: "reverse", button: true },
  { id: "press", choices: ["operate", "build"] },
  { id: "speed", choices: ["cozy", "slow", "fast"] },
  { id: "tunnel", choices: ["fitting", "short", "real"] },
  { id: "pages", choices: ["all", "one"] },
  { id: "light", choices: ["real", "day", "dusk", "night"] },
  { id: "motion", choices: ["smooth", "calm"] },
  { id: "language", choices: ["auto", "en", "de"] },
];
const TEXTS = {
  en: {
    fields: { reverse: "Turn the train around", press: "Short tap", speed: "Speed", tunnel: "Time in tunnels", pages: "Route", light: "Time of day", motion: "Motion", language: "Language" },
    choices: {
      press: { operate: "Train, switches, signals", build: "Change connections" },
      speed: { cozy: "Cozy", slow: "Slow", fast: "Fast" }, tunnel: { fitting: "Fitting: 4 seconds at most", short: "Short: 1 second", real: "Real: as long as the way is" },
      pages: { all: "Across all pages", one: "Every page for itself" }, light: { real: "Real time", day: "Always day", dusk: "Always evening", night: "Always night" },
      motion: { smooth: "Smooth", calm: "Reduced" }, language: { auto: "Automatic", en: "English", de: "Deutsch" },
    },
    note: "Track tiles that touch connect by themselves, also onto the next page. An open end digs a tunnel to the next open end.\n\nTap the train: it stops at a small station, or goes on. That always works, whatever a short tap does otherwise.\nTap a switch: it changes direction.\nTap any other track: a signal goes up and the train stops there the next time it comes by. Tap again to take the signal away.\n\nHold a key: its track takes the next possible connection, straight, curve or switch. Keep holding for more.\n\nShort tap: here you can swap tapping and holding, which is handy while building.\n\nTurning around is only for the train on the railway of this tile. All other settings apply to all tiles.",
  },
  de: {
    fields: { reverse: "Zug wenden", press: "Kurz tippen", speed: "Tempo", tunnel: "Zeit im Tunnel", pages: "Strecke", light: "Tageszeit", motion: "Bewegung", language: "Sprache" },
    choices: {
      press: { operate: "Zug, Weichen, Signale", build: "Verbindungen durchschalten" },
      speed: { cozy: "Gemütlich", slow: "Langsam", fast: "Schnell" }, tunnel: { fitting: "Passend: höchstens 4 Sekunden", short: "Kurz: 1 Sekunde", real: "Echt: so lange, wie der Weg ist" },
      pages: { all: "Über alle Seiten", one: "Jede Seite für sich" }, light: { real: "Nach der Uhr", day: "Immer Tag", dusk: "Immer Abend", night: "Immer Nacht" },
      motion: { smooth: "Flüssig", calm: "Reduziert" }, language: { auto: "Automatisch", en: "English", de: "Deutsch" },
    },
    note: "Gleise, die sich berühren, verbinden sich von selbst, auch auf die nächste Seite. Ein offenes Ende gräbt einen Tunnel zum nächsten offenen Ende.\n\nZug antippen: Er hält an einem kleinen Bahnhof oder fährt weiter. Das geht immer, egal was kurzes Tippen sonst tut.\nWeiche antippen: Sie stellt sich um.\nJedes andere Gleis antippen: Ein Signal erscheint, und der Zug hält dort, wenn er das nächste Mal vorbeikommt. Noch einmal tippen nimmt das Signal weg.\n\nTaste halten: Das Gleis nimmt die nächste mögliche Verbindung an, Gerade, Kurve oder Weiche. Weiter halten schaltet weiter.\n\nKurz tippen: Hier kannst du Tippen und Halten vertauschen, praktisch beim Bauen.\n\nWenden gilt nur für den Zug auf der Strecke dieser Kachel. Alle anderen Einstellungen gelten für alle Kacheln.",
  },
};
export const textsFor = (language) => TEXTS[language] ?? TEXTS.en;
export const clean = (saved) => Object.fromEntries(FIELDS.filter(({ button }) => !button).map(({ id, choices }) => [id, choices.includes(saved?.[id]) ? saved[id] : choices[0]]));
