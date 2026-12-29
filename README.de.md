# St(r)eam Train

Eine Pixel-Modelleisenbahn quer über dein Stream Deck. Leg Gleise zwischen deine eigenen Tasten, und eine kleine Dampflok kommt vorbei, durch Kurven, über Weichen und durch Tunnel.

![St(r)eam Train auf einem Stream Deck](media/demo.webp)

[![Züge ausgeliefert: Zahl der Downloads](https://img.shields.io/github/downloads/Undreamed/stream-train/total?style=for-the-badge&labelColor=2b2f28&color=4f8a3c&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiI%2BPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTEgM2g2djFINnYzaDRWNEg5VjJoNHYyaC0xdjNoMnYyaDF2M2gtMWEyIDIgMCAwIDEtNCAwSDlhMiAyIDAgMCAxLTQgMCAyIDIgMCAwIDEtNCAwVjRIMXptMiAydjJoMlY1eiIvPjwvc3ZnPg%3D%3D&label=Z%C3%BCge%20ausgeliefert)](../../releases)

**[Im Browser ausprobieren](https://undreamed.github.io/stream-train/demo/#de)**, auch ohne Stream Deck. · [English version](README.md)

> **Vibe coded.** Ideen und Tests sind von einem Menschen, den Code hat Claude geschrieben. Es ist ein kostenloses Hobbyprojekt. Fehler gefunden oder eine Idee? [Schreib ein Issue](../../issues) oder eine Mail an [plugins@undreamed.link](mailto:plugins@undreamed.link).

## Installieren

1. Unter [Releases](../../releases) die Datei mit der Endung `.streamDeckPlugin` herunterladen und doppelklicken.
2. In der Stream-Deck-Software in der Aktionsliste nach **St(r)eam Train** suchen.
3. **Gleis** auf ein paar Tasten ziehen, nebeneinander oder mit Lücken.

Für jedes Stream Deck mit Tasten, vom Mini bis zum XL: Leg so viele oder so wenige Gleise, wie du magst. Braucht Windows 10 oder neuer und Stream Deck 7.1 oder neuer.

Alle Größen laufen durch automatische Tests, das Modell mit 15 Tasten ist auch von Hand ausprobiert.

## So funktioniert es

![Eine längere Strecke auf einem Stream Deck](media/tour.webp)

- **Gleise verbinden sich von selbst.** Was sich berührt, wird zu Geraden, Kurven, Weichen oder Kreuzungen, auch vom rechten Rand einer Seite zum linken Rand der nächsten. Gleise, die nebeneinander her laufen, bleiben getrennt.
- **Du bestimmst, wohin es geht.** Halte eine Taste, und ihr Gleis nimmt die nächste mögliche Verbindung an: Gerade, Kurve oder Weiche, abzweigend von jedem Ende. Weiter halten schaltet weiter. Die Nachbarn ziehen von selbst nach.
- **Offene Enden graben Tunnel.** Ein Ende sucht geradeaus nach einem anderen offenen Ende, dann um die Ecke, dann irgendwo auf der Seite, dann auf anderen Seiten desselben Profils. Gibt es keins, führt der Tunnel zum anderen Ende der eigenen Strecke. Der Zug bleibt also nie stecken.
- **Ein Zug je Strecke.** Er fährt weiter, während du auf einer anderen Seite bist.

| Antippen | Was passiert |
| --- | --- |
| Den Zug | Er hält an einem kleinen Bahnhof, der nur für die Pause auftaucht, oder fährt weiter. |
| Eine Weiche | Sie stellt sich um. Die hellen Schienen zeigen, wohin es geht. Das zählt für Züge, die vom einzelnen Ende kommen, alle anderen fahren einfach durch. |
| Jedes andere Gleis | Ein Signal erscheint, und der Zug hält dort, wenn er das nächste Mal vorbeikommt. Noch einmal tippen nimmt es weg. Führen die Weichen nicht dorthin, hält der Zug stattdessen an oder fährt weiter. |

## Einstellungen

Klick in der Stream-Deck-Software eine der Kacheln an.

| Einstellung | Wirkung |
| --- | --- |
| **Zug wenden** | Schickt den Zug auf der Strecke dieser Kachel in die andere Richtung. |
| **Kurz tippen** | Bedient die Bahn, und Halten baut. Oder umgekehrt, praktisch beim Bauen. Den Zug antippen hält ihn immer an oder schickt ihn los. |
| **Tempo** | Etwa 2,4, 4 oder 1,3 Sekunden je Taste. |
| **Zeit im Tunnel** | Höchstens 4 Sekunden, immer 1 Sekunde, oder so lange, wie der Weg wirklich ist. |
| **Strecke** | Über alle Seiten, oder jede Seite für sich mit eigenem Zug. |
| **Tageszeit** | Nach der Uhr, oder immer Tag, Abend oder Nacht. Nachts leuchten Fenster und Scheinwerfer. |
| **Bewegung, Sprache** | Die Bewegung lässt sich reduzieren. Deutsch und Englisch. |
| **Updates** | Sieht beim Öffnen dieser Seite nach einer neuen Version, höchstens einmal am Tag, oder nur, wenn du fragst. |

Alle außer der ersten gelten für alle Kacheln.

## Gut zu wissen

- Um gelöschte Kacheln zu bemerken und die Reihenfolge der Seiten zu kennen, liest das Plugin die Profildateien der Stream-Deck-Software. Es schreibt dort nie hinein.
- Für Updates fragt das Plugin GitHub nach der neuesten Version. Mehr macht es im Netz nie, und du kannst es abschalten. Über dich oder dein Deck wird nichts gesendet, GitHub sieht aber wie jede Webseite deine IP-Adresse. Installiert wird ein Update nur, wenn du den Knopf drückst und in der Stream-Deck-Software bestätigst.

## Lizenz

[MIT](LICENSE). Mach damit, was du willst. Sollten wir uns mal treffen und du findest, es war es wert, darfst du mir ein Bier ausgeben.

Kein Produkt von Elgato. Stream Deck ist eine Marke von Corsair Memory, Inc.
