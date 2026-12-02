# BLOCKWERK — Bitcoin-Atlas · Prototyp Shot 01–03

Scroll-getriebener Web-Prototyp (three.js + GSAP ScrollTrigger + Lenis), umgesetzt nach dem Figma-Entwurf „Website v2 · Signal-Protokoll“.

## Starten

Die Seite nutzt ES-Module und muss über einen lokalen Server laufen (nicht per Doppelklick auf `index.html`).

```
start.bat               # Windows: startet den Server und öffnet den Browser
python serve.py 5180    # oder manuell → http://localhost:5180
```

Alle Bibliotheken und Schriften liegen in `vendor/` und `fonts/`. Es wird kein npm und keine Internetverbindung benötigt.

Mit `?at=<abschnitt>:<0–1>` springt die Seite direkt an eine Scroll-Position, z. B. `http://localhost:5180/?at=s012:0.7`.

## Abschnitte

| ID | Inhalt | Scroll |
|---|---|---|
| s01 | Hero „Wie entsteht Bitcoin?“: Glyph-Flip, Terminal, Split-Flap-Nonce, Münze klickbar | 100 vh |
| s012 | Proof-of-Work: GPU stehend → flach → zerlegt, SHA-256-Die fliegt heraus, CAD-Callouts | pin 300 % |
| s02 | Wallet: Münze fällt hinein, Deckel öffnet, UTXO-Karten fächern auf, Schlüssel ↔ UTXO #1 | pin 220 % |
| s03 | Zahlung: horizontales Karussell, Gleichung & Raw-TX folgen der Karte, Kollaps zum Signal | pin 320 % |

## Struktur

```
index.html            Markup (Artboard 1440 × 900 je Abschnitt, Koordinaten = Figma)
src/main.js           Boot, Lenis ↔ ScrollTrigger, gemeinsame Frame-Schleife
src/lib/              Artboard-Skalierung, Text-Motion (Glyph-Flip, Scramble, Mask-Rise, Marquee),
                      Split-Flap, Chrome (Nav-Kette, TX-Tracker, Rail, Fadenkreuz-Cursor)
src/three/            Hidden-Line-Materialien (kit), Stage, Modelle: coin, gpu, wallet
src/sections/         Controller je Abschnitt + coinOverlay (Münze über alle Abschnitte)
3d/                   Python-Renderer der statischen PNG-Keyframes (Referenz für die Modelle)
```

`prefers-reduced-motion` schaltet Lenis und die Intro-Animationen ab.
