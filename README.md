# St(r)eam Train

A pixel-art model railway across the keys of your Stream Deck. Put track between your own keys and a small steam train comes along, through curves, switches and tunnels.

![St(r)eam Train on a Stream Deck](media/demo.webp)

[![Trains delivered: number of downloads](https://img.shields.io/github/downloads/Undreamed/stream-train/total?style=for-the-badge&labelColor=2b2f28&color=4f8a3c&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiI%2BPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTEgM2g2djFINnYzaDRWNEg5VjJoNHYyaC0xdjNoMnYyaDF2M2gtMWEyIDIgMCAwIDEtNCAwSDlhMiAyIDAgMCAxLTQgMCAyIDIgMCAwIDEtNCAwVjRIMXptMiAydjJoMlY1eiIvPjwvc3ZnPg%3D%3D&label=trains%20delivered)](../../releases)

**[Try it in your browser](https://undreamed.github.io/stream-train/demo/)**, no Stream Deck needed. · [Deutsche Version](README.de.md)

> **Vibe coded.** The ideas and the testing are human, the code was written by Claude. It is a free hobby project. Found a bug or have an idea? [Open an issue](../../issues) or write to [plugins@undreamed.link](mailto:plugins@undreamed.link).

## Install

1. Download the `.streamDeckPlugin` file from [Releases](../../releases) and double-click it.
2. In the Stream Deck app, look for **St(r)eam Train** in the action list.
3. Drag **Track** onto a few keys, next to each other or with gaps.

Made for every Stream Deck with keys, from Mini to XL: lay as much or as little track as you like. Needs Windows 10 or later and Stream Deck 7.1 or later.

All sizes go through automatic tests, the 15-key model has also been tried by hand.

## How it works

![A longer line on a Stream Deck](media/tour.webp)

- **Track connects by itself.** Tiles that touch become straights, curves, switches or crossings, also from the right edge of one page to the left edge of the next. Tracks running side by side stay apart.
- **You decide where it leads.** Hold a key and its track takes the next possible connection: straight, curve or switch, branching from either end. Keep holding for more. Neighbors follow by themselves.
- **Open ends dig tunnels.** An end looks straight ahead for another open end, then around the corner, then anywhere on the page, then on other pages of the same profile. If there is none, the tunnel leads back to the other end of its own track. So the train never gets stuck.
- **One train per railway.** It keeps going while you are on another page.

| Tap | What happens |
| --- | --- |
| The train | It stops at a small station that appears just for the break, or goes on. |
| A switch | It changes direction. The bright rails show which way is set. That matters for trains coming from the single end, all others just pass. |
| Any other track | A signal goes up, and the train stops there the next time it comes by. Tap again to take the signal away. If the switches do not lead there, the train stops or goes on instead. |

## Settings

Click any of the tiles in the Stream Deck app.

| Setting | What it does |
| --- | --- |
| **Turn the train around** | Sends the train on this tile's railway the other way. |
| **Short tap** | Uses the railway, and holding builds. Or the other way round, which is handy while building. Tapping the train always stops it or sends it on. |
| **Speed** | About 2.4, 4 or 1.3 seconds per key. |
| **Time in tunnels** | At most 4 seconds, always 1 second, or as long as the way really is. |
| **Route** | Across all pages, or every page for itself with its own train. |
| **Time of day** | Follows the clock, or always day, evening or night. At night the windows and the headlight are on. |
| **Motion, Language** | Motion can be reduced. English and German. |
| **Updates** | Looks for a new version when you open this page, once a day at most, or only when you ask. |

All but the first apply to all tiles.

## Good to know

- To notice deleted tiles and to know which page comes next, the plugin reads Stream Deck's profile files. It never writes to them.
- To find updates, the plugin asks GitHub for the newest version. That is all it ever does online, and you can turn it off. Nothing about you or your deck is sent, but like any website GitHub sees your IP address. An update is only installed when you press the button and confirm it in the Stream Deck app.

## Development

```
npm install
npm test
npm run build
```

`npm run build` puts the installer into `dist`, `npm run demo` serves the demo page, which runs the same code in the browser. Where the track leads is in `bin/network.js`, the trains are in `bin/railway.js`, the drawing is in `bin/scenery.js`. There are no runtime dependencies.

## License

[MIT](LICENSE). Do what you like with it. If we ever meet and you think it is worth it, you can buy me a beer.

Not affiliated with Elgato. Stream Deck is a trademark of Corsair Memory, Inc.
