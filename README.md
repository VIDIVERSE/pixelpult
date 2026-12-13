# PixelPult Lite

**LED-Wand-Effekte im Takt der Musik – für Partys, Vereinsfeste, Proberaum und Wohnzimmer.**

PixelPult Lite ist die freie Version von PixelPult – die einfache Art, eine LED-Wand anzusteuern.
Ein Bildschirm, ein Klick auf **„Auf die Wand“**, dann nur noch Effekt und Farbe wählen. Läuft unter Windows ohne Installation, zeigt das Bild im Vollbild auf dem zweiten Bildschirm (LED-Wand bzw. Video-Prozessor) und folgt auf Wunsch dem Takt der Musik.

**Website & Live-Demo im Browser:** https://vidiverse.github.io/pixelpult/

![PixelPult Lite](docs/screenshot.png)

## Was drin ist

- **18 Effekte**: Welle, Plasma, Tunnel, Warp, Equalizer, Matrix, Streifen, Geometrie, Beat-Farbe, Feuer, Laser, Disco-Kugel, Pulsringe, Sterne, Spirale, Schachbrett, Oszilloskop, Konfetti
- **7 Farbpaletten**, weiche Überblendungen, Helligkeit, Effekt-Tempo
- **Post-Effekte** über alles: Kaleidoskop, Spiegeln, Pixel-Look, Nachzieh-Spuren, RGB-Versatz, Zoom-Puls im Takt, Invertieren
- **Programme im Takt**: Abläufe wie „4 Takte Welle, 4 Takte Tunnel, Farbe alle 8 Takte“ – bis zu 8 Programme
- **Takterkennung über Mikro/Line-In** (AudioWorklet, Onset-Analyse, Tempo- und Phasen-Tracking) mit Anzeige der Sicherheit, dazu TAP und SYNC
- **Drop-Erkennung**: nach einem Break kommt der Bass zurück → Blitz und nächster Effekt
- **Auto-Wechsel** alle X Takte, **Strobo**, **Blitz**, **Blackout**
- **Eigener Lauftext und eigenes Logo**: Text unten, mittig oder oben (steht still oder läuft durch), Logo als PNG an fünf Positionen, auf Wunsch pulsierend im Takt
- **Update-Hinweis**: Gibt es auf GitHub eine neuere Version, zeigt das Pult oben „Update verfügbar“ – ein Klick öffnet die Download-Seite
- **LED-Wand-Werkzeuge**: frei einstellbare Auflösung, Testbilder (Raster, Lauflinie, Pixel-Check, Graustufen …), **Farbkorrektur** (Weißabgleich, Gamma, Schwarzwert, Sättigung)

## In drei Schritten auf die Wand

1. [Neueste Version herunterladen](../../releases/latest) (`PixelPult-Lite-x.y.z.exe`) und starten – keine Installation nötig. Die LED-Wand (bzw. den Video-Prozessor) als **zweiten Bildschirm** an den PC hängen.
2. Unter **Einstellungen → LED-Wand** die echte Pixelanzahl der Wand eintragen (z. B. 384 × 192).
3. **„Auf die Wand“** klicken – das Bild geht im Vollbild auf den zweiten Bildschirm. Ohne zweiten Bildschirm öffnet sich ein Fenster zum Ausprobieren.

Auf dem Hauptbildschirm liegt nur, was man live braucht: Vorschau, Effekte, Farben, Helligkeit, Tempo, Blitz, Strobo und Blackout. Takterkennung, Post-Effekte, Text & Logo, Programme, Testbilder und Farbkorrektur stehen unter **Einstellungen** (Taste `E`).

### Tasten

| Taste | Funktion |
|---|---|
| `1`–`9`, `←` `→` | Effekt wählen |
| `C` | nächste Farbe |
| `Leertaste` | TAP (Tempo eintippen) |
| `Y` | SYNC (auf die „1“ setzen) |
| `+` / `-` | BPM hoch/runter |
| `S` (halten) | Strobo |
| `F` | Blitz |
| `B` | Blackout |
| `A` | Effekte automatisch wechseln |
| `M` | Eingang (Mikro/Line-In) an/aus |
| `T` | Lauftext an/aus |
| `L` | Logo an/aus |
| `E` | Einstellungen öffnen/schließen |
| `Esc` | Einstellungen schließen bzw. Programm stoppen |

## Selbst bauen

```bash
npm install
npm start          # zum Ausprobieren
npm run dist       # baut dist/PixelPult-Lite-x.y.z.exe (Windows, portable)
```

Der Aufbau ist bewusst einfach: `engine.js` enthält Effekte, Post-Effekte, Farbkorrektur, Testbilder und die Takterkennung, `index.html` das Pult und das Ausgabe-Fenster, `main.js` die Fenster-Verwaltung von Electron.

## Hinweis: Logo nach 5 Stunden

Läuft PixelPult Lite **länger als 5 Stunden am Stück**, zeigt die Wand unten rechts ein kleines PixelPult-Logo. Für Partys, Proben und Vereinsfeste reicht das locker – und ein Neustart des Programms setzt die Zeit zurück. Im Pult steht dann oben „Logo auf der Wand“, damit du weißt, woher es kommt. Die Vollversion von PixelPult zeigt kein Logo.

## Lizenz – privat frei, kommerziell bitte melden

PixelPult Lite steht unter der **[PolyForm Noncommercial License 1.0.0](LICENSE)**.

- ✅ **Erlaubt**: private Nutzung, Hobby, Ausprobieren, Lernen, Verändern – und Nutzung durch gemeinnützige Organisationen (z. B. Vereine, Schulen)
- ❌ **Nicht erlaubt ohne eigene Lizenz**: kommerzielle Nutzung – z. B. bezahlte Veranstaltungen, Verleih/Vermietung, Einsatz in einer Firma oder als Teil eines kommerziellen Produkts

**Du willst PixelPult kommerziell nutzen?** Dann melde dich bei mir – über ein [Issue in diesem Repo](../../issues/new). Es gibt auch die Vollversion von PixelPult mit Fernsteuerung, Stream-Deck- und MIDI-Unterstützung, Lichtpult-Anbindung und vielem mehr.

---

## English (short)

**PixelPult Lite** – beat-synced visuals for LED walls (Windows, Electron). 18 effects, 7 palettes, post effects (kaleidoscope, mirror, pixelate, trails, RGB split, beat zoom, invert), beat-synced programs, microphone/line-in beat detection with drop detection, your own scrolling text and logo, update notice, test patterns and colour correction. The UI is in German – an English website is at https://vidiverse.github.io/pixelpult/en/.

After 5 hours of continuous use, a small PixelPult logo appears in the bottom-right corner of the wall; restarting the app resets the timer.

Licensed under the **PolyForm Noncommercial License 1.0.0** – free for personal and other noncommercial use. For commercial use, please get in touch via an [issue](../../issues/new).

© 2026 Jonathan Reinhardt
