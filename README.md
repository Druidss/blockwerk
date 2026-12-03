# BLOCKWERK — Bitcoin-Atlas · Shot 01–07

Scroll-getriebene Website (three.js + GSAP ScrollTrigger + Lenis), umgesetzt nach dem Figma-Entwurf „Website v2 · Signal-Protokoll“. Ab Shot 03 folgt die Seite einer einzigen Zahlung (`TX 7f3a…c21e`) bis zur dritten Bestätigung.

## Starten

Die Seite nutzt ES-Module und muss über einen lokalen Server laufen (nicht per Doppelklick auf `index.html`).

```
start.bat               # Windows: startet den Server und öffnet den Browser
start.command           # macOS: im Finder doppelklicken (oder ./start.command im Terminal)
python3 serve.py 5180   # oder manuell → http://localhost:5180
```

macOS benötigt Python 3 (`python3 --version`; falls nicht vorhanden: `xcode-select --install`). Wenn Gatekeeper das Öffnen blockiert: Rechtsklick → „Öffnen“. Bei einem Download als ZIP muss das Skript eventuell erst mit `chmod +x start.command start-demo.command` ausführbar gemacht werden.

Alle Bibliotheken und Schriften liegen in `vendor/` und `fonts/`. Es wird kein npm und keine Internetverbindung benötigt.

Mit `?at=<abschnitt>:<0–1>` springt die Seite direkt an eine Scroll-Position, z. B. `http://localhost:5180/?at=s04:0.5`.

### Demo (nur Shot 01–02)

```
start-demo.bat          # Windows: Server auf Port 5182, öffnet http://localhost:5182/?demo
start-demo.command      # macOS: dasselbe per Doppelklick
```

`?demo` zeigt nur Hero, Proof-of-Work und Wallet; Navigation, Menü und Footer werden automatisch auf diese Kapitel gekürzt. Der Parameter funktioniert mit jedem Server, z. B. `http://localhost:5180/?demo`.

## Abschnitte

| ID | Inhalt | Typ | Scroll |
|---|---|---|---|
| s01 | Hero „Wie entsteht Bitcoin?“: Glyph-Flip, Terminal, Split-Flap-Nonce, Münze klickbar | einfach | 100 vh |
| s012 | Proof-of-Work: GPU stehend → flach → zerlegt, SHA-256-Die fliegt heraus, CAD-Callouts | komplex 3D | pin 300 % |
| s02 | Wallet: Münze fällt hinein, Deckel öffnet, UTXO-Karten fächern auf, Schlüssel ↔ UTXO #1 | einfach, hell | pin 220 % |
| s03 | Zahlung: horizontales Karussell, Gleichung & Raw-TX folgen der Karte, Kollaps zum Signal | einfach, Karussell | pin 320 % |
| s04 | Broadcast: 60 Knoten leuchten Hop für Hop auf, Pakete laufen über die Kanten, Kamera fährt zu Knoten 04 | komplex 3D | pin 260 % |
| s05 | Mempool: Gebühren-Histogramm, Wartezeit-Uhr, Ticker; TX wird in den Kandidaten-Block gepackt | einfach, hell | pin 200 % |
| s06 | Block: Schichten stapeln sich, Orbit + Explosion, Merkle-Pfad leuchtet, TX-Schublade, Blockkopf-Tabelle | komplex 3D | pin 260 % |
| s07 | Kette: neue Blöcke wachsen aus dem Drahtgitter, Bestätigungen 1 → 2 → 3, Ketten-Leiste klickbar | einfach, horizontal | pin 260 % |
| foot | Kapitel-Kette, Wortmarke mit Kerning-Squeeze | einfach | 100 vh |

## Struktur

```
index.html            Markup (Artboard 1440 × 900 je Abschnitt, Koordinaten = Figma)
src/main.js           Boot, Lenis ↔ ScrollTrigger, gemeinsame Frame-Schleife
src/lib/              Artboard-Skalierung, Text-Motion (Glyph-Flip, Scramble, Mask-Rise, Marquee),
                      Split-Flap, CAD-Leader-Linien, Chrome (Nav-Kette, TX-Tracker, Rail, Cursor)
src/three/            Hidden-Line-Materialien (kit), Stage, Modelle:
                      coin, gpu, wallet, network, mempool, block, chain
src/sections/         Controller je Abschnitt, base.js (gemeinsame 3D-Shot-Logik),
                      coinOverlay (Münze über alle Abschnitte)
3d/                   Python-Renderer der statischen PNG-Keyframes (Referenz für die Modelle)
```

`prefers-reduced-motion` schaltet Lenis und die Intro-Animationen ab.
