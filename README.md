<p align="center"><img src="src/renderer/assets/logo-512.png" width="160" alt="Slaxx3D"></p>

# Slaxx3D

**Einfaches 3D-Modellieren, Gelenke, Animation, Licht & Atmosphäre – mit Export nach PNG, MP4, 3D-Film und Blender.**
Frei für alle (GPL-3.0). Für Windows, macOS (Apple Silicon) und Linux (AppImage). Deutsch & Englisch.

*Done by IT-DUMMKOPFEN*

---

## Funktionen

- **Modellieren aus Grundkörpern:** Würfel (auch abgerundet), Kugel, Zylinder, Kegel, Pyramide, Ring, Kapsel, Fläche, Scheibe, Rohr, Ikosaeder, Knoten, Treppe und 3D-Text. Alle Maße bleiben jederzeit änderbar.
- **Steine & Asteroiden:** kantige Brocken mit einstellbarer Anzahl an Ecken, Unregelmäßigkeit, Streckung, Kratern und Zerklüftung, dazu Zufallsform per Würfeln und die Vorlagen Kiesel, Stein, Felsbrocken, Kristall und Asteroid.
- **3D-Text mit Systemschriften:** jede installierte Schrift (Windows, macOS, Linux) oder eine eigene TTF/OTF-Datei. Die benutzten Zeichen werden im Projekt mitgespeichert.
- **Modell-Bibliothek mit 978 freien Modellen** und Vorschaubildern (KayKit, CC0 · Kenney Starter Kits, MIT/CC0): Möbel, Restaurant, Stadt, Weltraum, Halloween, Dungeon, Mittelalter-Hexfelder, Figuren, Fahrzeuge. Suche auf Deutsch und Englisch, funktioniert offline.
- **Skelette für Mensch, Katze und Hund** mit allen wichtigen Gelenken (Kopf, Hals, Brust, Hüfte, Schultern, Ober-/Unterarme, Hände, Oberschenkel, Schienbeine, Füße; bei Tieren dazu Maul, Pfoten und Schwanz). Ein fertiges Modell wird per Klick zugeordnet – egal ob aus vielen Teilen (starr an den Knochen) oder aus einem Stück (weiche Verformung, automatische Gewichtung).
- **Fertige Animationen:** 13 Motion-Capture-Aufnahmen der CMU für den Menschen (Gehen, Joggen, Rennen, Springen, Weitsprung, Hampelmann, Winken, Boxen, Tanzen, Hinsetzen, Ball schießen, Dehnen, Rad schlagen) plus Stehen, Nicken, Kopf schütteln, Jubeln und Verbeugen; für Hund und Katze Gehen, Traben, Rennen, Sitzen, Hinlegen, Springen, Umschauen, Schwanzwedeln, Bellen, Strecken. Mit Wiederholungen, Tempo und „auf der Stelle“.
- **Beispielszene „Stadt im All“** (`examples/Stadt-im-All.s3d`): Stadt aus der Modell-Bibliothek mit Stadtrand und Grüngürtel, fahrenden Autos bei Nacht, fliegenden Autos im All, Sternenkugel, sich drehenden Asteroiden Grüße als 3D-Metalltext mit kreisenden Discolichtern über den Asteroiden und einem 6-minütigen Kameraflug: vier Autoverfolgungen, um acht Asteroiden herum, je drei Textzeilen lesen und den Text umkreisen, Tiefflug über die Stadt und genau zurück zum Startpunkt – ohne je ein Objekt zu berühren.
- **Kombinieren:** gruppieren, unterordnen (Drag & Drop im Szenenbaum) und **zusammenlegen** per Boolescher Operation (Vereinen, Abziehen, Schnittmenge).
- **Gelenke:** Scharnier (1 Achse), Kugelgelenk und fest, jeweils mit Winkelgrenzen. Gelenkketten für Arme, Beine, Roboter und Türen. Mit dem Drehpunkt-Modus lässt sich der Drehpunkt verschieben, ohne die Teile zu bewegen.
- **Material & Texturen:** Vorlagen (Kunststoff, Metall, Chrom, Gold, Glas, Gummi, Lack, Leuchtend …), Metall/Rauheit/Glas/Leuchten, eingebaute Muster (Holz, Marmor, Stein, Gras, Ziegel, Schachbrett …) oder eigene Bilder. Wie oft die Textur wiederholt wird, wählst du per Klick (1×–8× oder eigene Zahl), dazu Relief. Bei Gruppen gilt das Material für alle enthaltenen Körper.
- **Licht:** Sonne, Punktlicht, Spot, Flächenlicht und Himmelslicht, alle mit Schatten. „Ausrichten auf“ hält Lichter und Kameras auf ein Ziel gerichtet.
- **Atmosphäre:** Farbe, Verlauf oder echter **Himmel** mit Sonnenstand, Dunst und Wolken (Vorlagen Morgen, Mittag, Abend, Dämmerung, Nacht). Dazu **Nebel** (linear oder dicht), Umgebungslicht, Spiegelungen, Belichtung und unendlicher Boden.
- **Animation:** Keyframes für alle Objekte, Lichter, Kameras und die Welt. Auto-Key, Zeitleiste mit verschiebbaren Keys und Übergängen (weich, linear, beschleunigen, abbremsen, Sprung).
- **Kamerafahrten:** Kreisfahrt 360°, Schraube 720°, Rundumblick, Quadrat, Ran-/Wegfahrt, Kranfahrt, Überflug, Schwenk, Acht, Vertigo-Effekt und Aufstieg. Eigene Kamerafahrten lassen sich als Vorlage speichern. **Kameraschnitte:** mehrere Kameras in einem Film – ab einem Bild filmt die nächste.
- **Bewegungsbahn:** Objekte fahren auf Oval, Kreis, Acht, Rechteck oder hin und her, drehen sich in Fahrtrichtung – oder **verfolgen** ein anderes Objekt und holen dabei auf.
- **Sechs interaktive Tutorials (DE/EN):** (1) Tisch, Stuhl, Tischdecke und Teller mit Kerze und Flamme bauen, Licht und Kamera stimmungsvoll setzen, ein Bild rendern und die Kamera um den Tisch fahren lassen. (2) Einen einfachen Menschen bauen, ihm ein Skelett geben, ihn laufen lassen und die Kamera um ihn kreisen lassen. (3) Ein Roboter-Clown jongliert auf einer Bühne mit rotem Vorhang drei Bälle auf echten Wurfbahnen – als nahtlose Endlosschleife. (4) Verfolgungsjagd: ovale Straße per Boolescher Operation, Häuser innen, Bäume außen, ein Polizeiauto mit Blaulicht jagt ein Auto. (5) Eine Mondbasis mit Mondautos, Kratern, Sternenhimmel und Erde als Standbild. (6) Der Start von Apollo 11: Saturn V in echter Größe mit Startturm, Feuer und Rauch, echter Flugbahn und fünf Kameras mit Schnitten. Bei jedem Schritt gibt es „Zeig’s mir“.
- **Echtzeit-Ansicht** plus eine **Render-Vorschau** im kleinen Fenster, die auf Wunsch fotorealistisch mit dem **Pathtracer** weiterrechnet.
- **Export:**
  - **PNG** mit Größen-Vorschlägen (720p, 1080p, 1440p, 4K, 8K, 9:16, Quadrat, eigene Größe), transparentem Hintergrund oder als Bildfolge.
  - **MP4 (H.264)** mit Qualitätsstufen, Auflösung, Bildrate und Bereich.
  - **3D-Filme und -Bilder:** Rot/Cyan, Rot/Grün, Links/Rechts (Side-by-Side) und Oben/Unten.
  - **3D-Modelle:** GLB/glTF (für **Blender**, inklusive Animation), OBJ und STL.
- **Import:** GLB/glTF, OBJ, STL und Bilder als Fläche.
- **Eigenes Speicherformat `.s3d`.**
- **Einsteiger- und Profi-Modus**, **Tag- und Nachtmodus**, Tooltips, Tastenkürzel.
- **Hilfe** mit einer kleinen **Geschichte der 3D-Grafik** (von Sketchpad über TRON, LightWave und Blender bis heute) sowie **Info** mit Autor, allen Lizenzen und Quellen.

## Download

Fertige Programme gibt es unter **[Releases](https://github.com/IT-DUMMKOPFEN/Slaxx3D/releases)**:

- **Windows:** `Slaxx3D-…-Windows-Setup.exe` (Installer) oder `…-Portable.exe` (ohne Installation)
- **macOS (Apple Silicon):** `.dmg` öffnen und Slaxx3D in „Programme“ ziehen. Beim ersten Start ggf. im Terminal `xattr -cr /Applications/Slaxx3D.app` ausführen.
- **Linux:** `.AppImage` ausführbar machen (`chmod +x`) und starten.

## Selbst bauen

```bash
npm install
npm start              # Slaxx3D starten
npm run dist:win       # bzw. dist:mac / dist:linux
npm run dev            # UI im Browser testen: http://localhost:5173/ui/index.html
```

GitHub Actions baut bei jedem Push automatisch alle drei Plattformen und testet sie (Smoke-Test inklusive MP4-Export). Ein Tag `v*` erzeugt ein Release.

## Das Format `.s3d`

`.s3d` ist gzip-komprimiertes JSON:

```jsonc
{
  "format": "slaxx3d", "version": 1, "app": "Slaxx3D 1.0.0", "author": "IT-DUMMKOPFEN",
  "objects": [ { "id": "…", "type": "box", "name": "Würfel", "pos": [0,0.5,0], "rot": [0,0,0], "scl": [1,1,1],
                 "params": { "w": 1, "h": 1, "d": 1 }, "mat": { "color": "#5b9dff", "metal": 0, "rough": 0.35 },
                 "keys": [ { "f": 0, "e": "smooth", "p": { "pos": [0,0.5,0], "rot": [0,0,0], "scl": [1,1,1] } } ],
                 "children": [] } ],
  "world":  { "bg": {…}, "sky": {…}, "fog": {…}, "ambient": {…}, "env": {…}, "exposure": 1 },
  "anim":   { "fps": 25, "start": 0, "end": 125, "worldKeys": [] },
  "render": { "camera": "…", "png": {…}, "video": {…} },
  "assets": { "textures": { "id": { "name": "…", "url": "data:image/png;base64,…" } },
              "geometries": { "id": { "attr": { "position": { "n": 3, "b": "<base64 Float32>" } }, "index": {…} } } }
}
```

Objekttypen: `box sphere cylinder cone pyramid torus knot capsule plane disc ico tube stairs rock text mesh group joint sun point spot area hemi camera`. Schriften liegen unter `assets.fonts` (Familie, Stil, Pfad und die benutzten Zeichen als Typeface-JSON). Winkel sind in Grad angegeben, Keyframes enthalten vollständige Zustände (`pos rot scl vis col opa glow emi lint lcol lang fov`).

## Bausteine & Lizenzen

| Baustein | Lizenz |
|---|---|
| [three.js](https://github.com/mrdoob/three.js) r187 | MIT |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.10.0 | MIT |
| [three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg) 0.0.19 | MIT |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) 0.0.28 | MIT |
| [opentype.js](https://github.com/opentypejs/opentype.js) 1.3.4 | MIT |
| [Electron](https://github.com/electron/electron) | MIT |
| [FFmpeg](https://ffmpeg.org) via [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) | GPL-3.0 |
| [electron-builder](https://github.com/electron-userland/electron-builder) | MIT |
| [Inter](https://github.com/rsms/inter) (Schrift der Oberfläche) | SIL OFL 1.1 |
| Droid Sans (Schrift für 3D-Text, aus three.js) | Apache-2.0 |
| [KayKit](https://github.com/KayKit-Game-Assets) von Kay Lousberg – 10 Pakete, 903 Modelle | CC0 |
| [Kenney Starter Kits](https://github.com/KenneyNL) – 5 Pakete, 75 Modelle | MIT / CC0 (Mini Arena) |
| [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (BVH: Bruce Hahne, [meshula/cmu-mocap](https://github.com/meshula/cmu-mocap)) – 13 Aufnahmen, umgerechnet mit `tools/anim/cmu2s3d.mjs` | frei („free for use in research and commercial projects“) |

Die Lizenztexte liegen im Ordner [`licenses/`](licenses) und sind in der App unter **Info** einsehbar. Icons, Logo, prozedurale Texturen und Oberfläche sind eigene Arbeit.

Slaxx3D selbst steht unter der **GNU General Public License v3.0 oder neuer**, siehe [LICENSE](LICENSE).

---

### English

Slaxx3D is a free, simple 3D modeling and animation program for Windows, macOS (Apple Silicon) and Linux. You build scenes from primitives, combine them (groups, booleans), add joints, materials, textures, lights, sky and fog, and animate everything with keyframes. Export to PNG (with size presets), MP4, stereo 3D (anaglyph red/cyan and red/green, side-by-side, top/bottom) and GLB/glTF/OBJ/STL for Blender. A built-in library offers 978 free models (KayKit CC0, Kenney MIT/CC0) with preview images. Skeletons for a human, a cat and a dog bind any model (separate parts or one bending mesh) and come with ready-made animations, including 13 CMU motion-capture clips. Six interactive tutorials (table with candle, walking person, juggling robot clown, police chase, moon base, Apollo 11 launch). Motion paths let objects drive along ovals or chase each other, and camera cuts switch between several cameras in one film. It has its own `.s3d` project format, beginner and pro modes, day and night themes, and German/English UI and help, including a short history of 3D graphics. Licensed under GPL-3.0. *Done by IT-DUMMKOPFEN.*


*The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.*
