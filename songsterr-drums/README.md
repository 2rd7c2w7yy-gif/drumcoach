# DrumFlow – Schlagzeug lernen wie mit Songsterr

Eine kleine Web-App (reines HTML/CSS/Vanilla-JS, ohne Build-Step und ohne externe Bibliotheken), mit der man Schlagzeug-Grooves lernen kann – im Stil von Songsterr: Song auswählen, Tempo herunterdrehen, mitspielen.

## Funktionen

- **Song-Bibliothek** mit 7 Grooves in 3 Schwierigkeitsstufen (🟢/🟡/🔴), BPM-Anzeige und gespeichertem Lernfortschritt (Sterne + beste Genauigkeit pro Song, via `localStorage`)
- **Noten-Highway** (Canvas): 2 Takte à 16 Sechzehntel pro Instrumentenzeile; beim Abspielen scrollen die Noten auf eine „Jetzt"-Linie zu, im Standby als statisches Raster
- **Drum-Kit** mit 8 spielbaren Pads (Kick, Snare, Hi-Hat, Crash, Ride, Tom 1–3), die beim Mitlaufen und beim Antippen aufleuchten
- **Web-Audio-Synthese** der Drum-Sounds (kein Sample-Download nötig)
- **Tempo-Regler** 50–100 % (inkl. Anzeige der effektiven BPM)
- **Transport**: Start/Stopp, Loop an/aus, Click (Metronom) an/aus, Einzähler (1 Takt) an/aus
- **Mitspiel-Bewertung**: PERFEKT / GUT / ZU FRÜH / ZU SPÄT / VERPASST mit Punkte-, Streak- und Genauigkeitsanzeige; Modus „Anhören" zum reinen Zuhören
- **Eingabe** per Touch (Pads) oder Tastatur: Leertaste = Kick, S = Snare, H = Hi-Hat, C = Crash, R = Ride, 1/2/3 = Toms

## Start

Einfach `index.html` im Browser öffnen (oder das Verzeichnis `songsterr-drums/` über GitHub Pages veröffentlichen). Audio startet nach der ersten Interaktion (Browser-Policy).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | HTML-Shell (Startbildschirm + Spieler) |
| `style.css` | Dark Theme, responsive |
| `songs.js` | Song-Daten (Titel, BPM, Schwierigkeit, Pattern-DSL) |
| `app.js` | Audio-Engine, Scheduler, Timing-Bewertung, Rendering |

## Song-Pattern

Pattern sind eine einfache DSL-Zeichenkette über 32 Sechzehntel (2 Takte), z. B.:

```
kick:0,8,16,24; snare:4,12,20,28; hihat:0,2,4,...,30; crash:0
```
