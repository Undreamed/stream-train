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
  { id: "lookup", choices: ["daily", "never"] },
  { id: "look", button: true },
];
const TEXTS = {
  en: {
    fields: { reverse: "Turn the train around", press: "Short tap", speed: "Speed", tunnel: "Time in tunnels", pages: "Route", light: "Time of day", motion: "Motion", language: "Language", lookup: "Updates", look: "Look for updates now" },
    choices: {
      press: { operate: "Train, switches, signals", build: "Change connections" },
      speed: { cozy: "Cozy", slow: "Slow", fast: "Fast" }, tunnel: { fitting: "Fitting: 4 seconds at most", short: "Short: 1 second", real: "Real: as long as the way is" },
      pages: { all: "Across all pages", one: "Every page for itself" }, light: { real: "Real time", day: "Always day", dusk: "Always evening", night: "Always night" },
      motion: { smooth: "Smooth", calm: "Reduced" }, language: { auto: "Automatic", en: "English", de: "Deutsch" }, lookup: { daily: "Look once a day at most", never: "Only when I ask" },
    },
    update: { ready: "Version {v} is out.", install: "Update now", page: "What is new?", version: "Version {v}", newest: "Version {v} is the newest.", looking: "Looking …", failed: "GitHub cannot be reached right now.", loading: "Downloading …", opened: "Please confirm in the Stream Deck app.", broken: "That did not work, nothing was changed. You can also download the update by hand." },
    note: "Track tiles that touch connect by themselves, also onto the next page. An open end digs a tunnel to the next open end.\n\nTap the train: it stops at a small station, or goes on. That always works, whatever a short tap does otherwise.\nTap a switch: it changes direction.\nTap any other track: a signal goes up and the train stops there the next time it comes by. Tap again to take the signal away.\n\nHold a key: its track takes the next possible connection, straight, curve or switch. Keep holding for more.\n\nShort tap: here you can swap tapping and holding, which is handy while building.\n\nUpdates: opening this page asks GitHub for the newest version, once a day at most. Nothing about you or your deck is sent. An update is only installed when you press the button and confirm.\n\nTurning around is only for the train on the railway of this tile. All other settings apply to all tiles.",
  },
  de: {
    fields: { reverse: "Zug wenden", press: "Kurz tippen", speed: "Tempo", tunnel: "Zeit im Tunnel", pages: "Strecke", light: "Tageszeit", motion: "Bewegung", language: "Sprache", lookup: "Updates", look: "Jetzt nach Updates suchen" },
    choices: {
      press: { operate: "Zug, Weichen, Signale", build: "Verbindungen durchschalten" },
      speed: { cozy: "Gemütlich", slow: "Langsam", fast: "Schnell" }, tunnel: { fitting: "Passend: höchstens 4 Sekunden", short: "Kurz: 1 Sekunde", real: "Echt: so lange, wie der Weg ist" },
      pages: { all: "Über alle Seiten", one: "Jede Seite für sich" }, light: { real: "Nach der Uhr", day: "Immer Tag", dusk: "Immer Abend", night: "Immer Nacht" },
      motion: { smooth: "Flüssig", calm: "Reduziert" }, language: { auto: "Automatisch", en: "English", de: "Deutsch" }, lookup: { daily: "Höchstens einmal am Tag nachsehen", never: "Nur wenn ich frage" },
    },
    update: { ready: "Version {v} ist da.", install: "Jetzt aktualisieren", page: "Was ist neu?", version: "Version {v}", newest: "Version {v} ist die neueste.", looking: "Sehe nach …", failed: "GitHub ist gerade nicht erreichbar.", loading: "Lade herunter …", opened: "Bitte in der Stream-Deck-Software bestätigen.", broken: "Das hat nicht geklappt, es wurde nichts verändert. Du kannst das Update auch von Hand herunterladen." },
    note: "Gleise, die sich berühren, verbinden sich von selbst, auch auf die nächste Seite. Ein offenes Ende gräbt einen Tunnel zum nächsten offenen Ende.\n\nZug antippen: Er hält an einem kleinen Bahnhof oder fährt weiter. Das geht immer, egal was kurzes Tippen sonst tut.\nWeiche antippen: Sie stellt sich um.\nJedes andere Gleis antippen: Ein Signal erscheint, und der Zug hält dort, wenn er das nächste Mal vorbeikommt. Noch einmal tippen nimmt das Signal weg.\n\nTaste halten: Das Gleis nimmt die nächste mögliche Verbindung an, Gerade, Kurve oder Weiche. Weiter halten schaltet weiter.\n\nKurz tippen: Hier kannst du Tippen und Halten vertauschen, praktisch beim Bauen.\n\nUpdates: Beim Öffnen dieser Seite wird GitHub nach der neuesten Version gefragt, höchstens einmal am Tag. Über dich oder dein Deck wird nichts gesendet. Installiert wird nur, wenn du den Knopf drückst und bestätigst.\n\nWenden gilt nur für den Zug auf der Strecke dieser Kachel. Alle anderen Einstellungen gelten für alle Kacheln.",
  },
};
export const textsFor = (language) => TEXTS[language] ?? TEXTS.en;
export const clean = (saved) => Object.fromEntries(FIELDS.filter(({ button }) => !button).map(({ id, choices }) => [id, choices.includes(saved?.[id]) ? saved[id] : choices[0]]));
// What the settings page shows about updates: a banner if there is something to do, and a line below the button that looks for them
export function aboutUpdates({ step, ready, latest, version, at }, language) {
  const { update } = textsFor(language), short = version.split(".").slice(0, 3).join("."), say = (id, v = short) => update[id].replace("{v}", v), busy = ["loading", "opened", "broken"].includes(step);
  return {
    banner: ready ? { text: [say("ready", latest.version), latest.news[language === "de" ? "de" : "en"], busy ? say(step) : ""].filter(Boolean).join("\n"), buttons: step === "loading" ? [] : [["install", update.install], ["page", update.page]] } : null,
    hint: step === "looking" || step === "failed" ? say(step) : ready || !at || !latest ? say("version") : say("newest"),
  };
}
