# PixelPult Lite

**LED-Wand-Effekte im Takt der Musik – für Partys, Vereinsfeste, Proberaum und Wohnzimmer.**

PixelPult Lite ist die freie Version von PixelPult, einem Programm zum Live-Steuern von LED-Wänden.
Es läuft unter Windows, zeigt die Effekte im Vollbild auf dem zweiten Bildschirm (also auf der LED-Wand bzw. ihrem Video-Prozessor) und folgt auf Wunsch dem Takt der Musik über ein Mikrofon oder den Line-In.

![PixelPult Lite](docs/screenshot.png)

## Was drin ist

- **18 Effekte**: Welle, Plasma, Tunnel, Warp, Equalizer, Matrix, Streifen, Geometrie, Beat-Farbe, Feuer, Laser, Disco-Kugel, Pulsringe, Sterne, Spirale, Schachbrett, Oszilloskop, Konfetti
- **7 Farbpaletten**, weiche Überblendungen, Helligkeit, Effekt-Tempo
- **Post-Effekte** über alles: Kaleidoskop, Spiegeln, Pixel-Look, Nachzieh-Spuren, RGB-Versatz, Zoom-Puls im Takt, Invertieren
- **Programme im Takt**: Abläufe wie „4 Takte Welle, 4 Takte Tunnel, Farbe alle 8 Takte“ – bis zu 8 Programme
- **Takterkennung über Mikro/Line-In** (AudioWorklet, Onset-Analyse, Tempo- und Phasen-Tracking) mit Anzeige der Sicherheit, dazu TAP und SYNC
- **Drop-Erkennung**: nach einem Break kommt der Bass zurück → Blitz und nächster Effekt
- **Auto-Wechsel** alle X Takte, **Strobo**, **Blitz**, **Blackout**
- **LED-Wand-Werkzeuge**: frei einstellbare Auflösung, Testbilder (Raster, Lauflinie, Pixel-Check, Graustufen …), **Farbkorrektur** (Weißabgleich, Gamma, Schwarzwert, Sättigung)

## Benutzen

1. [Neueste Version herunterladen](../../releases/latest) (`PixelPult-Lite-x.y.z.exe`) und starten – keine Installation nötig.
2. Die LED-Wand (bzw. den Video-Prozessor) als **zweiten Bildschirm** an den PC hängen.
3. In PixelPult Lite auf **„Ausgabe auf die Wand“** klicken – die Ausgabe geht im Vollbild auf den zweiten Bildschirm. Ohne zweiten Bildschirm öffnet sich ein normales Fenster zum Ausprobieren.
4. Unter **LED-Wand** die echte Pixelanzahl der Wand eintragen (z. B. 384 × 192).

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
| `A` | Auto-Wechsel |
| `M` | Mikro an/aus |
| `Esc` | Programm stoppen |

## Selbst bauen

```bash
npm install
npm start          # zum Ausprobieren
npm run dist       # baut dist/PixelPult-Lite-x.y.z.exe (Windows, portable)
```

Der Aufbau ist bewusst einfach: `engine.js` enthält Effekte, Post-Effekte, Farbkorrektur, Testbilder und die Takterkennung, `index.html` das Pult und das Ausgabe-Fenster, `main.js` die Fenster-Verwaltung von Electron.

## Lizenz – privat frei, kommerziell bitte melden

PixelPult Lite steht unter der **[PolyForm Noncommercial License 1.0.0](LICENSE)**.

- ✅ **Erlaubt**: private Nutzung, Hobby, Ausprobieren, Lernen, Verändern – und Nutzung durch gemeinnützige Organisationen (z. B. Vereine, Schulen)
- ❌ **Nicht erlaubt ohne eigene Lizenz**: kommerzielle Nutzung – z. B. bezahlte Veranstaltungen, Verleih/Vermietung, Einsatz in einer Firma oder als Teil eines kommerziellen Produkts

**Du willst PixelPult kommerziell nutzen?** Dann melde dich bei mir – über ein [Issue in diesem Repo](../../issues/new). Es gibt auch die Vollversion von PixelPult mit Fernsteuerung, Stream-Deck- und MIDI-Unterstützung, Lichtpult-Anbindung und vielem mehr.

---

## English (short)

**PixelPult Lite** – beat-synced visuals for LED walls (Windows, Electron). 18 effects, 7 palettes, post effects (kaleidoscope, mirror, pixelate, trails, RGB split, beat zoom, invert), beat-synced programs, microphone/line-in beat detection with drop detection, test patterns and colour correction. The UI is in German.

Licensed under the **PolyForm Noncommercial License 1.0.0** – free for personal and other noncommercial use. For commercial use, please get in touch via an [issue](../../issues/new).

© 2026 Jonathan Reinhardt
