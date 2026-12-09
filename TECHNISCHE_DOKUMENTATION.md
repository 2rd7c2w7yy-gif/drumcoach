# DrumCoach AI – Alesis Edition (v3.37)
## Technische Programm-Dokumentation

> **Stand:** v3.37 – 3 Instrumente (Schlagzeug, E-Bass, E-Gitarre), 12 Songs, Sample-basiertes Audio, Startbildschirm, Seek/Scrubbing, Cache-Busting.

---

## 1. Projektübersicht

| Eigenschaft | Wert |
|---|---|
| Projekttyp | Progressive Web App (PWA), modulare Mehr-Datei-Struktur |
| Dateien | `index.html` (HTML-Shell), `style.css`, `app.js` (IIFE), `samples/*.wav` (10 Samples), `README.md`, `TECHNISCHE_DOKUMENTATION.md` |
| Deployment | GitHub Pages; Auto-Push via `.git/hooks/post-commit`; Assets mit Cache-Busting `?v=3.37` + `no-cache`-Meta-Tags |
| Zweck | Lern-App für Schlagzeug (Alesis 8-Pad), E-Bass und E-Gitarre (iPhone, iPad, Desktop) |
| Technologie | Reines HTML5/CSS3/Vanilla-JS (ES5-artig, IIFE-gekapselt) – keine Bibliotheken, kein Build-Step |
| Audio | Web Audio API: **echte Samples** (`samples/`, CC0/frei) mit Pitch-Shift, Synthese als Fallback |
| Rendering | 4 × `<canvas>` (2D), `requestAnimationFrame`-Loop mit selektivem Redraw |
| Persistenz | `localStorage` (`dc_key`, `dc_view`, `dc_progress`, `dc_instrument`) |
| Externe Abhängigkeiten | optional Google Gemini API für 2-stufige KI-Songanalyse |
| Debugging | `window.__dc` (S, actx, nowS, initAudio), JS-Fehler als Toast |

**Kernfunktionen:** Startbildschirm mit Instrument- und Song-Kacheln (nach Schwierigkeit gruppiert/farbcodiert), 2-Takt-Loop (32 Sechzehntel) mit 4 Leveln pro Song, 3D-Rhythm-Highway, spielbares Kit/Fretboard, Timing-Bewertung (Pad-Tap/Fretboard-Tap oder Mikrofon-Onset), Click, Einzähler, Spulen (Buttons/Pfeiltasten/Touch-Scrubbing), Begleitungs-Toggle (andere Instrumente, Level 2, 75 %), Statistik + persistierter Lernfortschritt, 2-stufige KI-Songanalyse.

---

## 2. Datei- und Code-Struktur

```
index.html    HTML-Shell: PWA-Meta, Topbar (Hauptmenü, Instrument-Schnellschalter, Mikro, ⚙️, 📊, 🎚, 📱),
              Startbildschirm (#startScreen: Instrument-Kacheln + Song-Kacheln nach diff gruppiert),
              Cockpit (4 Canvases: #matCanvas, #kitCanvas, #hwCanvas, #waveCanvas), 5 Modals
style.css     komplettes CSS (Dark Theme, Ansichtsklassen, Kacheln, Fretboard etc.)
app.js        komplettes JS in einer IIFE mit 'use strict'
samples/      kick/snare/hihat/crash/ride/tom1-3.wav (Open Source Drumkit, CC0, 44,1 kHz/16-bit/mono,
              normalisiert), bass.wav (E1), guitar.wav (E2) aus tonejs-instruments
```

`app.js` ist in Sektionen gegliedert: UI-Dispatcher → Pad-Map/DSL/Validator → Presets (+ Level-Kondensierung, Bass-/Gitarren-Linien, ROOTS, notePos) → State/Audio/Scheduler → Aktionen → KI → Canvases/Rendering → Boot.

---

## 3. Datenmodell

- `PADS`: 8 Drum-Pads + Pseudo-Pads `bass`/`guitar` (Code B/G, eigene Farben) mit `nx/ny/rx/ry`, `l7/l4`, `mRow`, `hand`, `def`, `band`.
- `parseSteps(dsl)`: DSL `padAlias:steps[:limb]|…` → `{step, pads:[{id,limb}]}`.
- `validateAndAuditSong()`: BPM-Clamp 48–185, Step-Clamp 0–31, Takt-1-Spiegelung auf +16, 2-Hände-Regel (max. 2 Hände, Snare=L bei Doppelgriff).
- `PRESETS`: **12 Songs** mit `title, artist, bpm, diff` (Drums), `diffStr` (Override Saiteninstrumente), `audit`, `levels[4]`. Level-Aufbau bei Ladung: L1 = alt L2, L2 = alt L3, L3 = alt L4 ohne Fills (Step ≥ 28), L4 = alt L4 voll.
- `ROOTS`: Grundton pro Song (E1, B1, F#1, G#1, G1, C#1, Bb1, A1, D1 …) für Bass/Gitarre.
- Bass-/Gitarren-Linien (`bassLevels`, `guitarLevels`): aus den Kick-Spuren abgeleitet; L1 = Viertel mit Grundton/Quinte, L2 = + Synkopen, L3 = Achtel + Oktave, L4 = + Sechzehntel-Fill. Gitarre = Bass + 24 Halbtöne. Jedes Event trägt `pos` = (Saite, Bund) via `notePos()` (Standardstimmung, tiefster Bund ≤ 15).
- Zustand `S`: u. a. `instrument` ('drums'|'bass'|'guitar'), `accomp`, `song, lvl, bpm, playing, t0, nextStep, notes/nMap, loopMode, viewPref, micOn, sens, lat, vol, score, streak, st, padSt, apiKey`.
- Schwierigkeit je Instrument: `diffFor()` — Drums: `diff`, Saiten: `diffStr`-Override oder BPM + Rhythmusdichte.

---

## 4. Audio-Engine

- `initAudio()`: lazy `AudioContext` (webkit-Fallback, Resume bei suspended, **frühes Unlock per touchstart** für iOS), Noise-Buffer, Sample-Loader.
- `nowS()`: Audio-Clock (`actx.currentTime + audioBase`), aber **nur wenn `actx.state === 'running'`**, sonst `performance.now()` — sonst friert die Clock auf iOS ein.
- `loadSamples()`/`playSample()`: `fetch` + `decodeAudioData` für `samples/*.wav`; `playSample(id, when, boost, rate)` mit `playbackRate`-Pitch-Shift (Bass-Referenz E1, Gitarre E2). Fallback: Synthese.
- Synthese (Fallback & Click): Kick = Sinus 160→43 Hz + Beater-Click; Snare = Korpus + Teppich (Bandpass 1,9 kHz + HP 5,2 kHz); Becken = Noise + inharmonische Metall-Partials; Toms = Pitch-Drop + Anschlag; Bass = Pluck (2 verstimmte Saws, Filterhüllkurve 3,2 kHz→280 Hz, Sub-Sinus); Gitarre = Power Chord durch tanh-WaveShaper (Amp) + Plektrum-Click. Click = 1320/880 Hz.
- `scheduleTick()`: selbstrekorrigierender `setTimeout` (Weckzeit = nächster Step − 140 ms Look-Ahead, geklemmt 4–120 ms). Einzähler = Steps −16…−1. Pro Step: Click, Events des aktiven Instruments (mit Judging-Noten), Begleitungs-Events aller anderen Instrumente auf **Level 2 mit 75 %**.

---

## 5. Timing-Bewertung & Eingänge

- `judgeHit()`: ±210 ms Fenster (25 ms Band-Malus), PERFEKT ≤55 ms (100×Streak), GUT ≤110 ms (65×), sonst FRÜH/SPÄT (25); Verpasst > 220 ms. Streak max ×8.
- Eingänge: Kit-Taps (elliptische Zonen), Fretboard-Taps (Saite × Bund, Bund 0 rechts), Mikrofon-Onset (Analyser fftSize 256, Peak-Schwellwert + Anstiegs-/Refraktärbedingung, Frequenzband lo/mid/hi, Latenz-Korrektur `lat`).

---

## 6. Rendering

`loop()` mit Zustands-Signatur: während Wiedergabe jeder Frame, im Standby nur bei Änderung/Resize (`forceRedraw`).

| Canvas | Inhalt |
|---|---|
| `#matCanvas` (iPad) | 32-Spalten-Matrix (5 Drum-Zeilen bzw. 1 Saiten-Zeile), Silben, Gems mit Sticking bzw. `Note Sx/By`, Antipp-Vorhör |
| `#kitCanvas` | Drum-Kit 1:1 **oder** Fretboard (Saiten horizontal, Sattel + Labels rechts, 12 Bünde, Ziel-Bund gehighlightet) |
| `#hwCanvas` | 3D-Highway (7/4-Spur bzw. 1 Saiten-Spur), Noten mit `Note Sx/By`, LEDs, Einzähler, Floats; **Touch/Maus-Scrubbing** (14 px/Step) |
| `#waveCanvas` | 64-Punkt-Wellenform |

---

## 7. UI & Navigation

- Dispatcher `data-action` (Touch/Click vereinheitlicht, 340 ms Doppel-Sperre).
- Topbar: 🏠 Hauptmenü (öffnet Startbildschirm), Instrument-Schnellschalter 🥁🎸🎶, 🎤 Mikro, ⚙️ Kalibrierung, 📊 Statistik, 🎚 Begleitung, 📱 Ansicht.
- Transport: START/STOPP, Loop (1+2/T1/T2), Click, Spulen (⏪−Takt, −1, +1, Takt+⏩; Pfeiltasten ±1 Schlag, Shift ±1 Takt).
- Level-Buttons 1–4 (Tempo 60/75/88/100 %).
- Startbildschirm: Instrument-Kacheln + Song-Kacheln gruppiert nach 🟢/🟡/🔴 (pro Instrument), inkl. KI-Suchkachel.
- Modals: Songs & KI, Prüfbericht, Kalibrierung, Statistik (inkl. Lernfortschritt `#stProg`), GitHub/API-Key.
- Cache-Busting: `style.css?v=…` / `app.js?v=…`, bei jedem Release Version bumpfen.

---

## 8. KI-Integration (optional)

`run-ai`: Titelsuche in PRESETS → sonst 2-stufiger Gemini-Call (`gemini-3-flash-preview`, 4 Levels JSON-Schema, dann kritische Zweitprüfung) → `validateAndAuditSong` → laden. Key in `localStorage` (`dc_key`), Retry 1 s/2 s, Fallback: regelbasierter Groove.

---

## 9. Betrieb & Sicherheit

- IIFE + `'use strict'`, `localStorage` per try/catch, PWA-Metadaten + Standalone-Safe-Area.
- HTTPS erforderlich für Mikro/KI/Samples.
- Git: Auto-Push via `.git/hooks/post-commit` (pusht `main`, Benachrichtigung via osascript); Credentials einmalig im Schlüsselbund speichern.
- Debug: `window.__dc` in der Safari-Konsole, Fehler-Toasts.

---

## 10. Erweiterbarkeit

- Neuer Song: Eintrag in `PRESETS` (DSL + `validateAndAuditSong`) + `diff`/`diffStr` + `ROOTS` — Bass/Gitarren-Linien werden automatisch abgeleitet.
- Sample austauschen: Datei in `samples/` ersetzen (Referenznoten: bass=E1, guitar=E2; Drums fest pro Pad).
- Neues Instrument: Eintrag in `PADS` + `*_STRINGS` + `notePos` + `playX()` + Scheduler-/Rendering-Zweige (String-Modus).

---

## 8. Änderungen in v3.36/3.37 (aus KI-Konzept-Dokument umgesetzt)

1. **Audio-DSP auf Sample-Basis:** Hi-Hat-Choke (neuer HH-Schlag kappt laufende Hi-Hat in 15 ms, `voices.hihat` + `chokeVoice`), monophones Saiten-Muting bei Bass/Gitarre (neuer Ton auf derselben Saite stoppt den alten in 12 ms, `voices.strings`), Strum-Delay bei Gitarre (Quinte +12 ms als zweiter Anschlag), Gitarren-Amp-Bus (`getGtrBus()`: Pre-EQ 820 Hz → tanh-Soft-Clipping → Highpass 85 Hz → Lowpass 4.8 kHz als 4x12-Cab-Sim; alle Gitarren-Sounds laufen darüber).
2. **Sustain-Balken + Akkord-Label auf dem Highway:** Saiten-Events tragen `dur` (in Steps; Presets: L1/L2 = 3, L3/L4 = 2); der Highway zeichnet den Balken hinter dem Notenblock; Gitarren-Blöcke zeigen Powerchord-Label (`E5↓`).
3. **MIDI-Import:** Datei-Input im Song-Modal (`#inpMidi`, `.mid/.midi`), eigener SMF-Parser (`parseMidi`, Format 0/1, Tempo-Event, pro Kanal gesplittet), GM-Kanal 10 → Alesis-Pads (`GM_DRUM`), tiefster melodischer Kanal → E-Bass (Notenlänge → `dur`, Saite/Bund via `notePos`), Gitarre wird aus Bass abgeleitet (`buildGuitarFromBass`). 4 Level werden aus der Spur abgeleitet (L1 Viertel, L2 gerade Achtel, L3 ohne Fill, L4 alles). Importierter Song landet in `PRESETS` + Startbildschirm.
4. **Tonhöhen-Erkennung (AudioWorklet/YIN):** Inline-Blob-Worklet `dc-pitch` (`PITCH_WORKLET_SRC`) erkennt Onset + Grundfrequenz (YIN, 38 Hz–1100 Hz) → `S.lastPitch {midi, t}`; `judgeHit(ht, padFilter, band, midi)` wertet bei Bass/Gitarre nur bei |Δmidi| ≤ 1 als Treffer, sonst „FALSCHER TON (X statt Y)“; erkannter Ton live in `uiDelta`. Tap auf dem Fretboard übergibt die gespielte MIDI-Note direkt.
5. **KI-Ausgabe symbolisch + Validator:** Prompt verlangt `bar` (0/1) + `beat`-Tokens (`1..4a`) statt Step-Zahlen; `compileAiLevels()` kompiliert deterministisch ins 32-Step-Raster (`BEAT_TOKEN`), ungültige Tokens landen als Fehler im Prüfbericht; 2-Hände-Regel weiterhin in `validateAndAuditSong`.
6. **Export-Sanitizer:** `download-html` leert `inpKey` vor dem Serialisieren und strippt `value="AIza…"` per Regex aus dem Export-Blob.

**v3.37 (Bugfixes nach kritischer Re-Review):**
- Tonhöhen-Prüfung in `judgeHit` greift jetzt am gefundenen Noten-Typ (`best.id`), nicht mehr am `padFilter` – damit gilt sie auch für Mikrofon-Onsets (padFilter = null).
- AudioWorklet `dc-pitch` hängte nicht am Destination → `process()` wurde nie gezogen; jetzt über Zero-Gain-Knoten an `destination` angebunden.
- Hi-Hat-Choke wird jetzt exakt zum Zeitpunkt des neuen Schlages ausgelöst (statt sofort).
