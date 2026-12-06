/* Slaxx3D – help texts (DE/EN) including a short history of 3D graphics.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */

const k = (s) => s.split('+').map(x => `<kbd>${x}</kbd>`).join('+');

const HIST_DE = [
  ['1963', 'Ivan Sutherland entwickelt am MIT <b>Sketchpad</b> – das erste interaktive Grafikprogramm. Mit einem Lichtgriffel zeichnet man direkt auf dem Bildschirm.'],
  ['1971', 'Henri Gouraud stellt das <b>Gouraud-Shading</b> vor: weiche Schattierung durch Interpolation zwischen den Eckpunkten.'],
  ['1972', 'Ed Catmull und Fred Parke animieren an der University of Utah <b>„A Computer Animated Hand“</b> – eine der ersten 3D-Animationen überhaupt.'],
  ['1974', 'Ed Catmull beschreibt den <b>Z-Buffer</b> und das <b>Texture Mapping</b> – beides steckt bis heute in jeder Grafikkarte.'],
  ['1975', 'Martin Newell modelliert die <b>Utah-Teekanne</b>, das berühmteste Testobjekt der 3D-Welt. Bui Tuong Phong veröffentlicht das <b>Phong-Shading</b> mit Glanzlichtern.'],
  ['1980', 'Turner Whitted zeigt <b>rekursives Raytracing</b> mit Spiegelungen und Brechung.'],
  ['1982', '<b>TRON</b> kommt ins Kino – mit den legendären Lichtrennern. Im selben Jahr zeigt „Star Trek II“ den „Genesis-Effekt“ von Lucasfilm.'],
  ['1984', 'Lucasfilm zeigt <b>„The Adventures of André & Wally B.“</b> mit Bewegungsunschärfe und weichen Formen.'],
  ['1986', 'Pixar wird eigenständig, der Kurzfilm <b>„Luxo Jr.“</b> mit der hüpfenden Lampe entsteht. Jim Kajiya formuliert die <b>Rendering-Gleichung</b> – die Grundlage des Pathtracings, das auch Slaxx3D nutzt. Auf dem Amiga begeistert Eric Graham mit dem raytracten <b>„Juggler“</b>.'],
  ['1988', 'Pixar veröffentlicht <b>RenderMan</b>. „Tin Toy“ gewinnt 1989 als erster Computerfilm einen Oscar.'],
  ['1990', 'Die große Zeit der Heimcomputer-3D: NewTek bringt den <b>Video Toaster</b> für den Amiga mit <b>LightWave 3D</b> heraus (später u. a. für „Babylon 5“ genutzt). Für DOS erscheint <b>3D Studio</b> von Autodesk.'],
  ['1993', '<b>Jurassic Park</b> zeigt fotorealistische Dinosaurier. Auf dem Amiga erscheint <b>Cinema 4D</b> von Maxon.'],
  ['1994', 'Ton Roosendaal beginnt im Studio NeoGeo mit der Entwicklung von <b>Blender</b>.'],
  ['1995', '<b>Toy Story</b> ist der erste komplett am Computer animierte Kinofilm.'],
  ['1996', '<b>3D Studio MAX</b> erscheint für Windows.'],
  ['1998', 'Alias|Wavefront veröffentlicht <b>Maya</b>, bis heute ein Standard in Film und Spielen.'],
  ['1999', 'NVIDIA nennt die GeForce 256 die erste <b>GPU</b>: Transformation und Beleuchtung laufen jetzt auf der Grafikkarte.'],
  ['2002', 'Nach einer Spendenaktion über 100.000 € wird <b>Blender freie Software</b> (GPL). Die Blender Foundation entsteht.'],
  ['2010', 'Ricardo Cabello („Mr.doob“) veröffentlicht <b>three.js</b> – die 3D-Bibliothek, auf der Slaxx3D aufbaut. 2011 folgt WebGL 1.0.'],
  ['2018', 'Mit NVIDIA RTX kommt <b>Echtzeit-Raytracing</b> in Spiele.'],
  ['2019', 'Blender 2.80 bringt die Echtzeit-Engine <b>Eevee</b> und eine neue Oberfläche.'],
  ['Heute', 'Pathtracing läuft sogar im Browser (z. B. three-gpu-pathtracer). <b>Slaxx3D</b> verbindet beides: schnelles Echtzeit-Rendern zum Arbeiten und Pathtracing für das fertige Bild.']
];
const HIST_EN = [
  ['1963', 'Ivan Sutherland creates <b>Sketchpad</b> at MIT – the first interactive graphics program, drawn with a light pen directly on the screen.'],
  ['1971', 'Henri Gouraud introduces <b>Gouraud shading</b>: smooth shading by interpolating between vertices.'],
  ['1972', 'Ed Catmull and Fred Parke animate <b>“A Computer Animated Hand”</b> at the University of Utah – one of the first 3D animations ever.'],
  ['1974', 'Ed Catmull describes the <b>Z-buffer</b> and <b>texture mapping</b> – both still inside every graphics card today.'],
  ['1975', 'Martin Newell models the <b>Utah teapot</b>, the most famous test object in 3D. Bui Tuong Phong publishes <b>Phong shading</b> with specular highlights.'],
  ['1980', 'Turner Whitted shows <b>recursive ray tracing</b> with reflections and refraction.'],
  ['1982', '<b>TRON</b> hits cinemas – with the legendary light cycles. The same year “Star Trek II” shows Lucasfilm’s “Genesis effect”.'],
  ['1984', 'Lucasfilm presents <b>“The Adventures of André & Wally B.”</b> with motion blur and soft shapes.'],
  ['1986', 'Pixar becomes independent and makes <b>“Luxo Jr.”</b> with the hopping lamp. Jim Kajiya formulates the <b>rendering equation</b> – the basis of path tracing, which Slaxx3D uses too. On the Amiga, Eric Graham amazes with the ray-traced <b>“Juggler”</b>.'],
  ['1988', 'Pixar releases <b>RenderMan</b>. In 1989 “Tin Toy” is the first computer film to win an Oscar.'],
  ['1990', 'The golden age of home computer 3D: NewTek ships the <b>Video Toaster</b> for the Amiga with <b>LightWave 3D</b> (later used e.g. for “Babylon 5”). Autodesk releases <b>3D Studio</b> for DOS.'],
  ['1993', '<b>Jurassic Park</b> shows photorealistic dinosaurs. <b>Cinema 4D</b> by Maxon appears on the Amiga.'],
  ['1994', 'Ton Roosendaal starts developing <b>Blender</b> at the NeoGeo studio.'],
  ['1995', '<b>Toy Story</b> is the first feature film made entirely by computer animation.'],
  ['1996', '<b>3D Studio MAX</b> is released for Windows.'],
  ['1998', 'Alias|Wavefront releases <b>Maya</b>, still a standard in film and games.'],
  ['1999', 'NVIDIA calls the GeForce 256 the first <b>GPU</b>: transform and lighting now run on the graphics card.'],
  ['2002', 'After a €100,000 crowdfunding campaign <b>Blender becomes free software</b> (GPL). The Blender Foundation is founded.'],
  ['2010', 'Ricardo Cabello (“Mr.doob”) releases <b>three.js</b> – the 3D library Slaxx3D is built on. WebGL 1.0 follows in 2011.'],
  ['2018', 'NVIDIA RTX brings <b>real-time ray tracing</b> to games.'],
  ['2019', 'Blender 2.80 introduces the real-time engine <b>Eevee</b> and a new interface.'],
  ['Today', 'Path tracing even runs in the browser (e.g. three-gpu-pathtracer). <b>Slaxx3D</b> combines both: fast real-time rendering to work with, and path tracing for the final image.']
];
const hist = (arr) => '<div class="timeline-hist">' + arr.map(([y, txt]) => `<div class="ev"><span class="yr">${y}</span> – ${txt}</div>`).join('') + '</div>';

const KEYS_DE = [
  ['W / E / R', 'Bewegen / Drehen / Skalieren'], ['X', 'Einrasten an/aus'], ['Y', 'Drehpunkt-Modus (nur Gelenk/Gruppe bewegen)'],
  ['Klick', 'Objekt auswählen'], [k('Umschalt') + ' / ' + k('Strg') + ' + Klick', 'Mehrere auswählen'], [k('Strg+A'), 'Alles auswählen'], ['Esc', 'Auswahl aufheben'],
  ['Entf', 'Löschen'], [k('Strg+D'), 'Duplizieren'], [k('Strg+G'), 'Gruppieren'], [k('Strg+Umschalt+G'), 'Gruppe auflösen'], ['J', 'Gelenk einfügen'],
  ['H', 'Ein-/Ausblenden'], ['F2', 'Umbenennen'], ['F', 'Auswahl ins Bild holen'], ['Pos1', 'Alles ins Bild holen'],
  ['1 / 3 / 7', 'Ansicht von vorne / rechts / oben'], ['0', 'Durch die Kamera schauen'], ['5', 'Freie Ansicht'],
  ['Linke Maustaste ziehen', 'Ansicht drehen'], ['Rechte / mittlere Maustaste', 'Ansicht verschieben'], ['Mausrad', 'Zoomen'],
  ['Leertaste', 'Abspielen / Pause'], ['← / →', 'Ein Bild zurück / vor'], [k('Umschalt') + '+← / →', 'Zum vorherigen / nächsten Keyframe'],
  ['K', 'Keyframe setzen'], [k('Alt+K'), 'Keyframe löschen'], ['P', 'Render-Vorschau ein/aus'],
  [k('Strg+Z') + ' / ' + k('Strg+Y'), 'Rückgängig / Wiederholen'], [k('Strg+S'), 'Speichern'], [k('Strg+O'), 'Öffnen'], [k('Strg+N'), 'Neu'], [k('Strg+I'), 'Importieren'],
  ['F12', 'Bild rendern (PNG)'], [k('Strg+F12'), 'Film rendern (MP4)'], ['F1', 'Hilfe']
];
const KEYS_EN = [
  ['W / E / R', 'Move / Rotate / Scale'], ['X', 'Snapping on/off'], ['Y', 'Pivot mode (move only the joint/group)'],
  ['Click', 'Select object'], [k('Shift') + ' / ' + k('Ctrl') + ' + click', 'Multi-select'], [k('Ctrl+A'), 'Select all'], ['Esc', 'Deselect'],
  ['Del', 'Delete'], [k('Ctrl+D'), 'Duplicate'], [k('Ctrl+G'), 'Group'], [k('Ctrl+Shift+G'), 'Ungroup'], ['J', 'Insert joint'],
  ['H', 'Show / hide'], ['F2', 'Rename'], ['F', 'Frame selection'], ['Home', 'Frame everything'],
  ['1 / 3 / 7', 'Front / right / top view'], ['0', 'Look through camera'], ['5', 'Free view'],
  ['Drag left mouse', 'Orbit view'], ['Right / middle mouse', 'Pan view'], ['Mouse wheel', 'Zoom'],
  ['Space', 'Play / pause'], ['← / →', 'Previous / next frame'], [k('Shift') + '+← / →', 'Previous / next keyframe'],
  ['K', 'Set keyframe'], [k('Alt+K'), 'Delete keyframe'], ['P', 'Render preview on/off'],
  [k('Ctrl+Z') + ' / ' + k('Ctrl+Y'), 'Undo / redo'], [k('Ctrl+S'), 'Save'], [k('Ctrl+O'), 'Open'], [k('Ctrl+N'), 'New'], [k('Ctrl+I'), 'Import'],
  ['F12', 'Render image (PNG)'], [k('Ctrl+F12'), 'Render film (MP4)'], ['F1', 'Help']
];
const keysTable = (arr) => '<table class="keys-table">' + arr.map(([a, b]) => `<tr><td>${/kbd/.test(a) ? a : a.split(' / ').map(x => /^[A-Z0-9←→]{1,4}$|^F\d+$|^Esc$|^Entf$|^Del$|^Pos1$|^Home$/.test(x) ? `<kbd>${x}</kbd>` : x).join(' / ')}</td><td>${b}</td></tr>`).join('') + '</table>';

export const HELP = {
  de: [
    { id: 'start', icon: 'rocket', title: 'Erste Schritte', html: `
<h2>Willkommen bei Slaxx3D</h2>
<p>Mit Slaxx3D baust du 3D-Szenen aus fertigen Formen zusammen, verbindest sie mit Gelenken, gibst ihnen Farben und Texturen, setzt Licht und Atmosphäre – und erweckst alles mit Keyframes zum Leben. Am Ende renderst du ein Bild (PNG), einen Film (MP4) oder sogar einen 3D-Film.</p>
<h3>In 5 Minuten zur ersten Animation</h3>
<ul>
<li><b>Objekt hinzufügen:</b> Klicke links unter „Hinzufügen“ z. B. auf <b>Kugel</b>.</li>
<li><b>Bewegen:</b> Ziehe an den farbigen Pfeilen im Ansichtsfenster (<kbd>W</kbd>). Drehen mit <kbd>E</kbd>, Größe mit <kbd>R</kbd>.</li>
<li><b>Farbe:</b> Rechts im Reiter <b>Material</b> eine Farbe oder Vorlage wie „Gold“ wählen.</li>
<li><b>Animieren:</b> Ziehe in der Zeitleiste unten den blauen Abspielkopf z. B. auf 2 s und verschiebe die Kugel. Weil <b>Auto-Key</b> an ist, merkt sich Slaxx3D Start und Ziel automatisch.</li>
<li><b>Abspielen:</b> <kbd>Leertaste</kbd>.</li>
<li><b>Rendern:</b> Oben rechts <b>Rendern → Film (MP4)</b>.</li>
</ul>
<div class="tip">Am besten lernst du Slaxx3D mit den <b>interaktiven Tutorials</b> (Doktorhut-Symbol oben rechts): Im ersten baust du einen Tisch mit Stuhl, Tischdecke und Kerze, setzt Licht und Kamera, renderst ein Bild und lässt die Kamera um den Tisch fahren. Im zweiten baust du einen einfachen Menschen, gibst ihm ein Skelett und lässt ihn laufen. Im dritten jongliert ein Roboter-Clown auf einer Bühne drei Bälle in einer Endlosschleife. Danach gibt es eine <b>Verfolgungsjagd</b> auf einer ovalen Straße, eine <b>Mondbasis</b> als Standbild und den <b>Start von Apollo 11</b> mit fünf Kameras.</div>
<div class="tip">Tipp: Oben gibt es den Schalter <b>Einsteiger / Profi</b>. Im Einsteiger-Modus sind seltene Einstellungen ausgeblendet. Im Profi-Modus siehst du alles.</div>
<h3>Ansicht steuern</h3>
<ul><li>Linke Maustaste ziehen: Ansicht drehen</li><li>Rechte oder mittlere Maustaste: verschieben</li><li>Mausrad: zoomen (dorthin, wo die Maus zeigt)</li><li>Doppelklick auf ein Objekt oder <kbd>F</kbd>: Objekt ins Bild holen</li></ul>` },
    { id: 'ui', icon: 'layers', title: 'Die Oberfläche', html: `
<h2>Die Oberfläche</h2>
<ul>
<li><b>Oben:</b> Datei-Menü, Rückgängig/Wiederholen, Werkzeuge (Bewegen, Drehen, Skalieren), Einrasten, „Kombinieren“, Einsteiger/Profi, <b>Rendern</b>, Render-Vorschau, Tag/Nacht, Sprache, Einstellungen, Hilfe und Info.</li>
<li><b>Links oben – Hinzufügen:</b> Grundkörper, Text, Treppe, Gruppen, Gelenke, Lichter, Kamera und Import.</li>
<li><b>Links unten – Szene:</b> Alle Objekte als Baum. Per Drag & Drop ordnest du Objekte unter (Eltern/Kind). Mit Auge und Schloss blendest du aus oder sperrst. Doppelklick benennt um.</li>
<li><b>Mitte – Ansichtsfenster:</b> Echtzeit-3D. Oben links die Ansichten (vorne, rechts, oben, Kamera), oben rechts Gitter, Schatten, Nebel, Helfer und Drahtgitter.</li>
<li><b>Render-Vorschau:</b> Das kleine Fenster zeigt das fertige Bild durch die aktive Kamera. Mit <b>Pathtracer</b> rechnet es fotorealistisch weiter. Du kannst es verschieben (Titelleiste) und in der Größe ändern (Ecke oben links).</li>
<li><b>Rechts – Eigenschaften:</b> Reiter Objekt, Material und Welt.</li>
<li><b>Unten – Zeitleiste:</b> Abspielen, Keyframes, Bereich und Bildrate.</li>
</ul>` },
    { id: 'objects', icon: 'box', title: 'Objekte & Kombinieren', html: `
<h2>Objekte</h2>
<p>Es gibt Würfel (auch mit runden Kanten), Kugel, Zylinder, Kegel, Pyramide, Ring, Kapsel, Fläche, Scheibe, Rohr, Ikosaeder, Knoten, Treppe und 3D-Text. Unter <b>Form</b> im Reiter Objekt änderst du die Maße jederzeit.</p>
<h3>Zusammenbauen</h3>
<ul>
<li><b>Gruppieren</b> (<kbd>Strg</kbd>+<kbd>G</kbd>): Mehrere Objekte bewegen sich gemeinsam.</li>
<li><b>Unterordnen:</b> Ziehe in der Szene ein Objekt auf ein anderes. Das Kind folgt dem Elternobjekt.</li>
<li><b>Zusammenlegen (Boolesche Operationen):</b> Wähle zwei oder mehr Körper und nutze <b>Kombinieren</b>:
<ul><li><b>Vereinen</b> – alles wird zu einem festen Körper.</li><li><b>Abziehen</b> – das zuletzt angeklickte Objekt (Hauptobjekt) behält seine Form, die anderen werden herausgeschnitten (z. B. ein Loch in eine Wand).</li><li><b>Schnittmenge</b> – nur der gemeinsame Teil bleibt.</li></ul></li>
<li><b>Importieren:</b> Modelle aus Blender und anderen Programmen als GLB/glTF, OBJ oder STL. Einfach ins Ansichtsfenster ziehen.</li>
<li><b>Bild als Fläche:</b> Ein Foto wird zu einer passenden Fläche mit Textur – praktisch für Hintergründe und Vorlagen.</li>
</ul>
<div class="tip">„Auf den Boden“ setzt ein Objekt genau auf die Bodenebene.</div>
<h3>Steine und Asteroiden</h3>
<p>Der Grundkörper <b>Stein</b> ist ein kantiger Brocken. Mit <b>Ecken</b> bestimmst du, wie viele Ecken (und damit Kanten) er hat: 4–8 ergibt scharfe Kristalle, 15–40 typische Steine, 60+ runde Felsen. <b>Unregelmäßig</b>, <b>Streckung X/Y/Z</b>, <b>Krater</b> und <b>Zerklüftung</b> formen ihn weiter, und <b>Würfeln</b> erzeugt eine neue Zufallsform. Die Vorlagen Kiesel, Stein, Felsbrocken, Kristall und Asteroid sind ein guter Start.</p>
<h3>Modell-Bibliothek</h3>
<p>Unter <b>Hinzufügen → Modell-Bibliothek</b> findest du fast 1000 fertige Modelle mit Vorschaubild: Möbel, Küche, Stadt, Weltraum, Halloween, Dungeon, Mittelalter, Figuren, Fahrzeuge und mehr. Suche oben (deutsch oder englisch), links nach Paket filtern, ein Klick fügt das Modell in der Mitte der Ansicht ein. Alle Modelle sind frei (CC0 bzw. MIT) und funktionieren ohne Internet; sie dürfen auch in eigenen Bildern und Filmen verwendet werden.</p>
<h3>3D-Text mit eigenen Schriften</h3>
<p>Beim Objekt <b>Text</b> wählst du unter <b>Schrift</b> jede installierte Schrift deines Computers (Windows, macOS, Linux) oder lädst eine TTF/OTF-Datei. Die benutzten Buchstaben werden im Projekt gespeichert – so sieht dein Text auch auf anderen Computern richtig aus.</p>` },
    { id: 'joints', icon: 'joint', title: 'Gelenke', html: `
<h2>Gelenke</h2>
<p>Ein Gelenk ist ein Drehpunkt, an dem andere Objekte hängen. So baust du Arme, Beine, Türen, Roboter oder Lampen.</p>
<h3>So geht’s</h3>
<ul>
<li>Wähle das Teil, das sich drehen soll (z. B. einen Zylinder als Unterarm).</li>
<li><b>Kombinieren → Gelenk oben</b> (oder <kbd>J</kbd> für die Mitte). Das Gelenk wird eingefügt und das Teil hängt daran.</li>
<li>Mit dem Drehen-Werkzeug (<kbd>E</kbd>) drehst du das Gelenk. Bei einem <b>Scharnier</b> geht das nur um eine Achse.</li>
<li>Für eine Kette (Schulter → Ellbogen → Hand) ziehst du in der Szene das nächste Gelenk unter das vorherige Teil.</li>
</ul>
<h3>Gelenkarten</h3>
<ul><li><b>Scharnier</b> – dreht nur um eine Achse (Knie, Tür).</li><li><b>Kugelgelenk</b> – dreht in alle Richtungen (Schulter).</li><li><b>Fest</b> – verbindet starr.</li></ul>
<p>Mit <b>Grenzen</b> legst du fest, wie weit sich ein Gelenk drehen darf, z. B. 0° bis 140° für einen Ellbogen. Der Regler <b>Beugen</b> dreht das Scharnier bequem.</p>
<div class="tip">Drehpunkt-Modus (<kbd>Y</kbd>): Damit verschiebst du nur das Gelenk, die angehängten Teile bleiben liegen. So legst du den Drehpunkt genau fest.</div>` },
    { id: 'material', icon: 'palette', title: 'Material & Texturen', html: `
<h2>Material & Texturen</h2>
<p>Im Reiter <b>Material</b> legst du fest, wie eine Oberfläche aussieht. Hast du mehrere Objekte ausgewählt, änderst du alle gleichzeitig.</p>
<ul>
<li><b>Vorlagen:</b> Kunststoff, Matt, Metall, Chrom, Gold, Kupfer, Glas, Gummi, Lack und Leuchtend.</li>
<li><b>Metall</b> und <b>Rauheit</b> bestimmen Glanz und Spiegelung. <b>Glas</b> macht das Objekt durchsichtig mit Lichtbrechung (am schönsten im Pathtracer).</li>
<li><b>Leuchten</b> lässt ein Objekt selbst strahlen, z. B. für Neon-Röhren oder Lichtrenner.</li>
<li><b>Texturen:</b> eingebaute Muster (Schachbrett, Holz, Marmor, Stein, Gras, Ziegel, Asphalt, Mondstaub, Sternenhimmel, Erde …) oder ein eigenes Bild. Unter <b>Wie oft?</b> legst du fest, wie oft das Bild auf dem Objekt wiederholt wird (1×, 2×, 3× … oder eine eigene Zahl). Mit <b>Relief</b> wirkt die Textur plastisch.</li>
</ul>` },
    { id: 'light', icon: 'sun', title: 'Licht & Atmosphäre', html: `
<h2>Licht</h2>
<ul>
<li><b>Sonne</b> – paralleles Licht mit scharfen Schatten, ideal für draußen.</li>
<li><b>Punktlicht</b> – strahlt in alle Richtungen (Glühbirne, Kerze).</li>
<li><b>Spot</b> – Lichtkegel (Bühne, Taschenlampe). Winkel und weicher Rand sind einstellbar.</li>
<li><b>Flächenlicht</b> – weiches Licht wie ein Fenster oder eine Softbox.</li>
<li><b>Himmelslicht</b> (Profi) – Himmel- und Bodenfarbe für sanftes Grundlicht.</li>
</ul>
<p>Über <b>Ausrichten auf</b> zeigt ein Licht oder eine Kamera immer auf ein Objekt – auch während der Animation.</p>
<h2>Welt & Atmosphäre</h2>
<ul>
<li><b>Hintergrund:</b> Farbe, Farbverlauf oder ein echter <b>Himmel</b> mit Sonnenstand. Vorlagen wie Morgen, Mittag, Abend, Dämmerung und Nacht helfen beim Start. Mit „Sonne koppeln“ richtet sich das Sonnenlicht nach dem Himmel.</li>
<li><b>Nebel:</b> „Linear“ (Anfang/Ende) oder „Dicht“ (Dichte). Im Pathtracer wird daraus echter Volumennebel.</li>
<li><b>Licht der Umgebung:</b> Grundhelligkeit, Spiegelungen der Umgebung und Belichtung.</li>
<li><b>Boden:</b> eine unendliche Bodenfläche, die Schatten auffängt.</li>
</ul>
<div class="tip">Auch die Welt lässt sich animieren: Setze im Reiter Welt Keyframes, z. B. für einen Sonnenuntergang.</div>` },
    { id: 'rigs', icon: 'bone', title: 'Skelette & fertige Animationen', html: `
<h2>Skelette & fertige Animationen</h2>
<p>Unter <b>Hinzufügen → Skelette</b> gibt es fertige Skelette für einen <b>Menschen</b>, eine <b>Katze</b> und einen <b>Hund</b>. Alle wichtigen Gelenke sind schon da: Kopf, Hals, Brust, Bauch, Hüfte, Schultern, Ober- und Unterarme, Hände, Oberschenkel, Schienbeine und Füße – bei Katze und Hund zusätzlich Maul, Pfoten, Sprunggelenke und ein beweglicher Schwanz. <b>Blau</b> ist die linke, <b>Rot</b> die rechte Seite.</p>
<h3>Ein Modell zuordnen</h3>
<ol><li>Baue oder lade dein Modell. Es sollte aufrecht stehen und nach vorne (+Z, zur Startkamera) schauen.</li>
<li>Füge das passende Skelett hinzu und klicke rechts auf <b>„Modell zuordnen…“</b>.</li>
<li>Wähle das Modell aus und lass <b>„An Modell anpassen“</b> an. Slaxx3D passt Größe und Position des Skeletts an.</li>
<li><b>Zuordnen</b> – fertig.</li></ol>
<p>Es ist egal, ob dein Modell aus <b>vielen Teilen</b> oder aus <b>einem Stück</b> besteht: Einzelteile (z. B. Oberarm, Unterarm) hängen starr am passenden Knochen. Ein Modell aus einem Stück wird <b>weich verformt</b> – es biegt sich an Knien, Ellbogen und Hüfte. Unter <b>Verbindung</b> kannst du das auch selbst festlegen.</p>
<div class="tip">Bei Figuren aus einem Stück, deren Arme abstehen, drückst du vor dem Zuordnen auf <b>T-Pose</b>. Passt ein Knochen nicht genau, verschiebe ihn mit <kbd>W</kbd>, bevor du zuordnest. Mit <b>„Vom Skelett lösen“</b> kannst du jederzeit neu anfangen.</div>
<h3>Selbst animieren</h3>
<p>Knochen anklicken (sie sind durch das Modell hindurch sichtbar) und mit <b>Drehen</b> (<kbd>E</kbd>) bewegen. Mit Auto-Key entstehen dabei Keyframes – genau wie bei anderen Objekten. <b>Grundhaltung</b> stellt alles gerade, <b>Links → Rechts</b> spiegelt eine Haltung auf die andere Seite.</p>
<h3>Fertige Animationen</h3>
<p>Mit <b>„Animation…“</b> legst du fertige Bewegungen auf das Skelett. Für den <b>Menschen</b> gibt es echte <b>Motion-Capture-Aufnahmen</b> der Carnegie Mellon University: Gehen, Joggen, Rennen, Hochspringen, Weitsprung, Hampelmann, Winken, Boxen, Tanzen, Hinsetzen, Ball schießen, Dehnen und Rad schlagen – dazu Stehen & atmen, Nicken, Kopf schütteln, Jubeln, Verbeugen und <b>Jonglieren</b>: Dabei fliegen bis zu drei Kugeln (z. B. „Ball 1–3“) auf echten Wurfbahnen im Takt von Hand zu Hand. <b>Hund</b> und <b>Katze</b> können Gehen, Traben, Rennen, Sitzen, Hinlegen, Springen, Umschauen und mehr.</p>
<p><b>Wiederholungen</b> gelten für Bewegungen in Schleife (z. B. Gehen). <b>Auf der Stelle</b> lässt die Figur am Platz laufen – praktisch, wenn du sie selbst über die Bühne bewegen willst. Die Animation landet als ganz normale Keyframes in der Zeitleiste und lässt sich danach weiter bearbeiten.</p>
<div class="tip">Für eine Kamerafahrt um eine laufende Figur wählst du als <b>Ziel</b> einen Knochen, z. B. <b>Brust</b>. Die Kamera kreist dann um den ganzen Weg und schaut immer auf die Figur.</div>` },
    { id: 'anim', icon: 'film', title: 'Animation', html: `
<h2>Animation mit Keyframes</h2>
<p>Ein <b>Keyframe</b> speichert zu einem Zeitpunkt Position, Drehung, Größe, Sichtbarkeit, Farbe, Leuchten sowie Licht- und Kamerawerte eines Objekts. Dazwischen rechnet Slaxx3D die Bewegung aus.</p>
<ul>
<li><b>Auto-Key</b> (roter Punkt in der Zeitleiste): Wenn du etwas veränderst, entsteht automatisch ein Keyframe am aktuellen Bild. Beim ersten Mal wird zusätzlich der alte Zustand am Anfang gespeichert.</li>
<li><b>Keyframe setzen</b> (<kbd>K</kbd>) speichert den aktuellen Zustand der Auswahl. Ohne Auswahl wird ein Welt-Keyframe gesetzt.</li>
<li>In der Zeitleiste: Keyframes <b>ziehen</b> zum Verschieben, <kbd>Umschalt</kbd>+Klick für mehrere, <b>Rechtsklick</b> für den Übergang (Weich, Linear, Beschleunigen, Abbremsen, Sprung) und zum Löschen. Doppelklick in eine Spur setzt einen Keyframe.</li>
<li><kbd>Strg</kbd>+Mausrad zoomt die Zeitleiste, das Mausrad scrollt die Spuren.</li>
<li>Den <b>Bereich</b> (Start/Ende) und die <b>Bildrate</b> stellst du rechts in der Zeitleiste ein.</li>
</ul>
<div class="tip">Drehungen über 360° gehen auch: Trage einfach 720° ein, dann dreht sich das Objekt zweimal.</div>
<h2>Kamerafahrten</h2>
<p><b>Kamerafahrt…</b> (in der Zeitleiste oder bei der Kamera) legt komplette Kamerafahrten an: <b>Kreisfahrt</b> 360°, <b>Schraube</b> 720° von unten nach oben, <b>Rundumblick</b> um die eigene Achse, <b>Quadrat</b> mit Blick zur Mitte, <b>Ran-/Wegfahrt</b>, <b>Kranfahrt</b>, <b>Überflug</b>, <b>Schwenk</b>, <b>Acht</b>, <b>Vertigo-Effekt</b> und <b>Aufstieg</b>. Du wählst Ziel, Dauer, Abstand und Höhe. Mit <b>Aktuelle Fahrt speichern</b> wird deine eigene, mit Keyframes gebaute Kamerafahrt zu einer Vorlage, die du immer wieder verwenden kannst.</p>
<h2>Kameraschnitte</h2>
<p>Ein Film darf mehrere Kameras haben. Gehe in der Zeitleiste zum gewünschten Bild, wähle eine Kamera und klicke im Inspektor auf <b>Schnitt hier</b> – ab diesem Bild filmt diese Kamera, bis zum nächsten Schnitt. Die Liste der Schnitte steht unter der Kamera; ein Klick springt hin, der Papierkorb löscht den Schnitt. Vorschau, Bild- und Filmexport halten sich daran.</p>
<h2>Bewegungsbahn</h2>
<p><b>Bewegungsbahn…</b> (in der Zeitleiste) lässt das ausgewählte Objekt auf einer Bahn fahren: <b>Oval</b> (gleiche Halbachsen = Kreis), <b>Acht</b>, <b>Rechteck</b> mit runden Ecken oder <b>Hin und her</b>. Du wählst Mitte, Größe, Tempo in km/h, Richtung und Dauer; die Vorderseite (+Z, wie bei den Autos der Bibliothek) zeigt immer in Fahrtrichtung. Mit <b>Verfolgen</b> fährt ein zweites Objekt dieselbe Bahn ein paar Sekunden hinterher – wird der Abstand kleiner, holt es auf. Das klappt auch mit einer Kamera, die über <b>Ausrichten auf</b> auf ein Auto schaut.</p>` },
    { id: 'render', icon: 'render', title: 'Rendern & Export', html: `
<h2>Rendern</h2>
<p>Gerendert wird immer durch die <b>aktive Kamera</b> (in der Szene grün markiert). Mit <kbd>0</kbd> schaust du durch sie hindurch, mit „Kamera = Ansicht“ übernimmt sie deine aktuelle Ansicht.</p>
<h3>Bild (PNG)</h3>
<p>Vorschläge: HD 720p, Full HD 1080p, QHD 1440p, 4K, 8K (Profi), Hochformat 9:16, Quadrat oder eigene Größe. Optional mit transparentem Hintergrund oder als Bildfolge.</p>
<h3>Film (MP4)</h3>
<p>H.264-Video mit den Qualitätsstufen Entwurf, Standard, Hoch und Maximal, Auflösung, Bildrate (24–60 fps) und Bereich. Wählst du eine andere Bildrate als die der Animation, rechnet Slaxx3D Zwischenbilder für flüssige Bewegung.</p>
<h3>Echtzeit oder Pathtracer</h3>
<ul><li><b>Echtzeit</b> ist sehr schnell und sieht aus wie das Ansichtsfenster.</li><li><b>Pathtracer</b> berechnet echte Lichtstrahlen: weiche Schatten, Spiegelungen, Glas, indirektes Licht. Mehr Samples bedeuten weniger Rauschen, aber längere Rechenzeit.</li></ul>` },
    { id: 'stereo', icon: 'glasses', title: '3D-Filme', html: `
<h2>3D-Filme und -Bilder (Stereo)</h2>
<p>Slaxx3D rendert für jedes Auge ein eigenes Bild und setzt beide zusammen:</p>
<ul>
<li><b>Rot/Cyan (Anaglyph)</b> – für die klassische Rot-Cyan-Brille. Die Farben bleiben recht gut erhalten.</li>
<li><b>Rot/Grün (Anaglyph)</b> – für Rot-Grün-Brillen.</li>
<li><b>Links/Rechts (Side-by-Side)</b> – für 3D-Fernseher, VR-Brillen und Beamer. Halbe Breite ist der TV-Standard, „volle Auflösung“ verdoppelt die Breite.</li>
<li><b>Oben/Unten</b> – wie Links/Rechts, nur übereinander.</li>
</ul>
<p>Der <b>Augenabstand</b> bestimmt die Tiefe (Standard 6,5 cm). Die <b>Fokusdistanz</b> der Kamera (Profi) legt fest, welche Entfernung genau auf der Bildschirmebene liegt.</p>` },
    { id: 'blender', icon: 'blender', title: 'Blender & Austausch', html: `
<h2>Nach Blender exportieren</h2>
<p>Über <b>Rendern → 3D-Modell exportieren</b> speicherst du deine Szene als <b>GLB</b> (empfohlen). In Blender: <i>Datei → Importieren → glTF 2.0 (.glb/.gltf)</i>.</p>
<ul><li>Übernommen werden Objekte, Hierarchie, Gelenke (als Empties), Materialien, Texturen, Kameras, Lichter und die <b>Animation</b>.</li>
<li><b>OBJ</b> enthält nur die Formen – gut für ältere Programme.</li>
<li><b>STL</b> ist für den 3D-Druck gedacht.</li></ul>
<h2>Importieren</h2>
<p>GLB/glTF, OBJ und STL lassen sich importieren, z. B. Modelle aus Blender oder von freien 3D-Plattformen. Zu große oder zu kleine Modelle werden automatisch auf eine handliche Größe gebracht.</p>` },
    { id: 'file', icon: 'save', title: 'Speichern (.s3d)', html: `
<h2>Das Slaxx3D-Format (.s3d)</h2>
<p>Projekte werden als <b>.s3d</b> gespeichert. Die Datei enthält alles: Objekte, Gelenke, Materialien, Texturen, Licht, Welt, Animation und Render-Einstellungen. Du kannst sie also problemlos weitergeben.</p>
<p>Technisch ist .s3d ein mit gzip komprimiertes JSON (Format „slaxx3d“, Version 1). Texturen stecken als Data-URL darin, importierte Formen als Base64-Zahlenfelder. Das Format ist offen dokumentiert und kann auch von anderen Programmen gelesen werden.</p>
<div class="tip">Slaxx3D speichert im Hintergrund regelmäßig eine Sicherung. Nach einem Absturz bietet es beim nächsten Start die Wiederherstellung an.</div>` },
    { id: 'keys', icon: 'keyboard', title: 'Tastenkürzel', html: '<h2>Tastenkürzel</h2>' + keysTable(KEYS_DE) },
    { id: 'history', icon: 'history', title: 'Geschichte der 3D-Grafik', html: '<h2>Eine kleine Geschichte der 3D-Grafik</h2><p>Von der ersten Linie auf dem Bildschirm bis zum Pathtracing im Browser – die wichtigsten Stationen und Programme:</p>' + hist(HIST_DE) +
      '<p class="note">Programme wie LightWave, Cinema 4D und Imagine begannen auf dem Amiga. Viele Ideen von damals – Gelenke, Keyframes, Raytracing – findest du auch in Slaxx3D.</p>' }
  ],
  en: [
    { id: 'start', icon: 'rocket', title: 'Getting started', html: `
<h2>Welcome to Slaxx3D</h2>
<p>With Slaxx3D you build 3D scenes from ready-made shapes, connect them with joints, give them colors and textures, add light and atmosphere – and bring everything to life with keyframes. Finally you render an image (PNG), a film (MP4) or even a 3D film.</p>
<h3>Your first animation in 5 minutes</h3>
<ul>
<li><b>Add an object:</b> on the left under “Add”, click e.g. <b>Sphere</b>.</li>
<li><b>Move:</b> drag the colored arrows in the viewport (<kbd>W</kbd>). Rotate with <kbd>E</kbd>, scale with <kbd>R</kbd>.</li>
<li><b>Color:</b> on the right in the <b>Material</b> tab, pick a color or a preset like “Gold”.</li>
<li><b>Animate:</b> in the timeline below, drag the blue playhead to e.g. 2 s and move the sphere. With <b>Auto-Key</b> on, Slaxx3D remembers start and end automatically.</li>
<li><b>Play:</b> <kbd>Space</kbd>.</li>
<li><b>Render:</b> top right <b>Render → Film (MP4)</b>.</li>
</ul>
<div class="tip">The best way to learn Slaxx3D are the <b>interactive tutorials</b> (graduation cap icon at the top right): in the first one you build a table with a chair, tablecloth and candle, set light and camera, render an image and let the camera circle the table. In the second one you build a simple person, give it a skeleton and make it walk. In the third one a robot clown juggles three balls on a stage in an endless loop. After that there’s a <b>police chase</b> on an oval road, a <b>moon base</b> as a still image and the <b>launch of Apollo 11</b> with five cameras.</div>
<div class="tip">Tip: at the top there is the <b>Beginner / Pro</b> switch. Beginner mode hides rarely used settings, Pro mode shows everything.</div>
<h3>Viewport navigation</h3>
<ul><li>Drag left mouse: orbit</li><li>Right or middle mouse: pan</li><li>Mouse wheel: zoom (towards the cursor)</li><li>Double-click an object or press <kbd>F</kbd>: frame it</li></ul>` },
    { id: 'ui', icon: 'layers', title: 'The interface', html: `
<h2>The interface</h2>
<ul>
<li><b>Top:</b> File menu, undo/redo, tools (move, rotate, scale), snapping, “Combine”, Beginner/Pro, <b>Render</b>, render preview, day/night, language, settings, help and info.</li>
<li><b>Top left – Add:</b> primitives, text, stairs, groups, joints, lights, camera and import.</li>
<li><b>Bottom left – Scene:</b> all objects as a tree. Drag & drop to parent objects. Hide or lock with the eye and lock icons. Double-click to rename.</li>
<li><b>Center – viewport:</b> real-time 3D. Top left: views (front, right, top, camera). Top right: grid, shadows, fog, helpers and wireframe.</li>
<li><b>Render preview:</b> the small window shows the final image through the active camera. <b>Path tracer</b> refines it photo-realistically. Move it by its title bar and resize it at the top-left corner.</li>
<li><b>Right – properties:</b> Object, Material and World tabs.</li>
<li><b>Bottom – timeline:</b> playback, keyframes, range and frame rate.</li>
</ul>` },
    { id: 'objects', icon: 'box', title: 'Objects & combining', html: `
<h2>Objects</h2>
<p>Available: cube (also with rounded edges), sphere, cylinder, cone, pyramid, torus, capsule, plane, disc, tube, icosahedron, knot, stairs and 3D text. Change dimensions any time under <b>Shape</b> in the Object tab.</p>
<h3>Building</h3>
<ul>
<li><b>Group</b> (<kbd>Ctrl</kbd>+<kbd>G</kbd>): several objects move together.</li>
<li><b>Parenting:</b> drag one object onto another in the scene tree. The child follows its parent.</li>
<li><b>Merging (boolean operations):</b> select two or more solids and use <b>Combine</b>:
<ul><li><b>Union</b> – everything becomes one solid.</li><li><b>Subtract</b> – the last clicked (primary) object keeps its shape, the others are cut out (e.g. a hole in a wall).</li><li><b>Intersect</b> – only the shared part remains.</li></ul></li>
<li><b>Import:</b> models from Blender and other programs as GLB/glTF, OBJ or STL. Just drop them onto the viewport.</li>
<li><b>Image as plane:</b> a photo becomes a matching textured plane – handy for backdrops and references.</li>
</ul>
<div class="tip">“Drop to ground” places an object exactly on the ground plane.</div>
<h3>Rocks and asteroids</h3>
<p>The <b>Rock</b> primitive is an edgy chunk. <b>Corners</b> sets how many corners (and therefore edges) it has: 4–8 gives sharp crystals, 15–40 typical stones, 60+ round boulders. <b>Irregular</b>, <b>Stretch X/Y/Z</b>, <b>Craters</b> and <b>Ruggedness</b> shape it further, and <b>Re-roll</b> creates a new random shape. The presets pebble, stone, boulder, crystal and asteroid are a good start.</p>
<h3>Model library</h3>
<p><b>Add → Model library</b> holds almost 1000 ready-made models with preview images: furniture, kitchen, city, space, Halloween, dungeon, medieval, characters, vehicles and more. Search at the top, filter by pack on the left, and one click inserts the model at the centre of the view. All models are free (CC0 or MIT), work offline and may be used in your own images and films.</p>
<h3>3D text with your own fonts</h3>
<p>For a <b>Text</b> object, pick any font installed on your computer (Windows, macOS, Linux) under <b>Font</b>, or load a TTF/OTF file. The letters you use are stored in the project, so your text looks right on other computers too.</p>` },
    { id: 'joints', icon: 'joint', title: 'Joints', html: `
<h2>Joints</h2>
<p>A joint is a pivot that other objects hang from. Use it to build arms, legs, doors, robots or lamps.</p>
<h3>How to</h3>
<ul>
<li>Select the part that should rotate (e.g. a cylinder as forearm).</li>
<li><b>Combine → Joint at top</b> (or <kbd>J</kbd> for the center). The joint is inserted and the part hangs from it.</li>
<li>Rotate the joint with the rotate tool (<kbd>E</kbd>). A <b>hinge</b> only turns around one axis.</li>
<li>For a chain (shoulder → elbow → hand), drag the next joint under the previous part in the scene tree.</li>
</ul>
<h3>Joint types</h3>
<ul><li><b>Hinge</b> – one axis (knee, door).</li><li><b>Ball</b> – all directions (shoulder).</li><li><b>Fixed</b> – rigid connection.</li></ul>
<p><b>Limits</b> define how far a joint may turn, e.g. 0° to 140° for an elbow. The <b>Bend</b> slider turns the hinge comfortably.</p>
<div class="tip">Pivot mode (<kbd>Y</kbd>): moves only the joint while the attached parts stay where they are – to place the pivot exactly.</div>` },
    { id: 'material', icon: 'palette', title: 'Material & textures', html: `
<h2>Material & textures</h2>
<p>The <b>Material</b> tab defines how a surface looks. With several objects selected, you change all of them at once.</p>
<ul>
<li><b>Presets:</b> plastic, matte, metal, chrome, gold, copper, glass, rubber, lacquer and glowing.</li>
<li><b>Metalness</b> and <b>roughness</b> control shine and reflection. <b>Glass</b> makes the object transparent with refraction (best in the path tracer).</li>
<li><b>Glow</b> makes an object emit light – for neon tubes or light cycles.</li>
<li><b>Textures:</b> built-in patterns (checker, wood, marble, stone, grass, bricks, asphalt, moon dust, starry sky, Earth …) or your own image. <b>How often?</b> sets how many times the image repeats on the object (1×, 2×, 3× … or your own number). <b>Relief</b> adds depth.</li>
</ul>` },
    { id: 'light', icon: 'sun', title: 'Light & atmosphere', html: `
<h2>Lights</h2>
<ul>
<li><b>Sun</b> – parallel light with crisp shadows, ideal outdoors.</li>
<li><b>Point light</b> – shines in all directions (bulb, candle).</li>
<li><b>Spot</b> – light cone (stage, flashlight). Angle and soft edge are adjustable.</li>
<li><b>Area light</b> – soft light like a window or softbox.</li>
<li><b>Hemisphere light</b> (Pro) – sky and ground color for gentle fill light.</li>
</ul>
<p>With <b>Look at</b>, a light or camera always points at an object – even during animation.</p>
<h2>World & atmosphere</h2>
<ul>
<li><b>Background:</b> color, gradient or a real <b>sky</b> with sun position. Presets: morning, noon, evening, dusk and night. “Link sun” aligns the sun light with the sky.</li>
<li><b>Fog:</b> “Linear” (start/end) or “Dense” (density). In the path tracer it becomes real volumetric fog.</li>
<li><b>Ambient lighting:</b> base brightness, environment reflections and exposure.</li>
<li><b>Ground:</b> an infinite ground plane that catches shadows.</li>
</ul>
<div class="tip">The world can be animated too: set keyframes in the World tab, e.g. for a sunset.</div>` },
    { id: 'rigs', icon: 'bone', title: 'Skeletons & ready-made animations', html: `
<h2>Skeletons & ready-made animations</h2>
<p>Under <b>Add → Skeletons</b> you find ready-made skeletons for a <b>human</b>, a <b>cat</b> and a <b>dog</b>. All important joints are there: head, neck, chest, belly, hips, shoulders, upper arms and forearms, hands, thighs, shins and feet – cat and dog also have a jaw, paws, hocks and a bendable tail. <b>Blue</b> is the left side, <b>red</b> the right side.</p>
<h3>Bind a model</h3>
<ol><li>Build or load your model. It should stand upright and look forward (+Z, towards the start camera).</li>
<li>Add the matching skeleton and click <b>“Bind model…”</b> on the right.</li>
<li>Choose the model and keep <b>“Fit to model”</b> on. Slaxx3D adjusts the size and position of the skeleton.</li>
<li><b>Bind</b> – done.</li></ol>
<p>It doesn’t matter whether your model has <b>many parts</b> or is <b>one piece</b>: separate parts (e.g. upper arm, forearm) hang rigidly on the matching bone. A model made of one piece <b>bends softly</b> at knees, elbows and hips. Under <b>Binding</b> you can choose this yourself.</p>
<div class="tip">For one-piece characters with arms sticking out, press <b>T-pose</b> before binding. If a bone doesn’t fit exactly, move it with <kbd>W</kbd> before you bind. <b>“Release from skeleton”</b> lets you start over any time.</div>
<h3>Animate it yourself</h3>
<p>Click a bone (bones are visible through the model) and turn it with <b>Rotate</b> (<kbd>E</kbd>). With Auto-Key this creates keyframes – just like with other objects. <b>Rest pose</b> straightens everything, <b>Left → right</b> mirrors a pose to the other side.</p>
<h3>Ready-made animations</h3>
<p><b>“Animation…”</b> puts ready-made movements on the skeleton. For the <b>human</b> there is real <b>motion capture</b> from Carnegie Mellon University: walk, jog, run, jump, long jump, jumping jacks, wave, boxing, dance, sit down, kick, stretch and cartwheel – plus idle, nod, shake head, cheer, bow and <b>juggling</b>: up to three spheres (e.g. “Ball 1–3”) fly on real throw curves from hand to hand in rhythm. <b>Dog</b> and <b>cat</b> can walk, trot, run, sit, lie down, jump, look around and more.</p>
<p><b>Repeats</b> apply to looping movements (e.g. walk). <b>In place</b> keeps the character on the spot – handy if you want to move it across the stage yourself. The animation ends up as normal keyframes in the timeline and can be edited further.</p>
<div class="tip">For a camera move around a walking character, choose a bone such as <b>Chest</b> as <b>target</b>. The camera then circles the whole way and always looks at the character.</div>` },
    { id: 'anim', icon: 'film', title: 'Animation', html: `
<h2>Animation with keyframes</h2>
<p>A <b>keyframe</b> stores an object’s position, rotation, size, visibility, color, glow and light/camera values at one point in time. Slaxx3D calculates the motion in between.</p>
<ul>
<li><b>Auto-Key</b> (red dot in the timeline): changing something creates a keyframe at the current frame automatically. The first time, the old state is also stored at the start.</li>
<li><b>Set keyframe</b> (<kbd>K</kbd>) stores the current state of the selection. Without a selection, a world keyframe is set.</li>
<li>In the timeline: <b>drag</b> keyframes to move them, <kbd>Shift</kbd>+click for several, <b>right-click</b> for the easing (smooth, linear, ease in, ease out, step) and delete. Double-click a track to set a keyframe.</li>
<li><kbd>Ctrl</kbd>+wheel zooms the timeline, the wheel scrolls the tracks.</li>
<li>Set the <b>range</b> (start/end) and <b>frame rate</b> on the right of the timeline.</li>
</ul>
<div class="tip">Rotations beyond 360° work too: enter 720° and the object spins twice.</div>
<h2>Camera moves</h2>
<p><b>Camera move…</b> (timeline or camera properties) creates complete camera flights: <b>orbit</b> 360°, <b>spiral</b> 720° from bottom to top, <b>look around</b> its own axis, <b>square</b> with the view to the center, <b>dolly in/out</b>, <b>crane</b>, <b>fly-over</b>, <b>swing</b>, <b>figure eight</b>, <b>vertigo effect</b> and <b>rise</b>. Choose target, duration, distance and height. With <b>Save current move</b> your own keyframed camera flight becomes a reusable preset.</p>
<h2>Camera cuts</h2>
<p>A film may have several cameras. Go to the frame you want in the timeline, select a camera and click <b>Cut here</b> in the inspector – from this frame on this camera films, until the next cut. The list of cuts is shown below the camera; a click jumps there, the bin deletes the cut. Preview, image and film export follow the cuts.</p>
<h2>Motion path</h2>
<p><b>Motion path…</b> (in the timeline) lets the selected object drive along a path: <b>oval</b> (equal half axes = circle), <b>figure eight</b>, <b>rectangle</b> with round corners or <b>back and forth</b>. Choose center, size, speed in km/h, direction and duration; the front (+Z, like the library cars) always points in the driving direction. With <b>Chase</b> a second object drives the same path a few seconds behind – if the gap gets smaller, it catches up. This also works with a camera that looks at a car via <b>Look at</b>.</p>` },
    { id: 'render', icon: 'render', title: 'Rendering & export', html: `
<h2>Rendering</h2>
<p>Rendering always uses the <b>active camera</b> (marked green in the scene tree). Press <kbd>0</kbd> to look through it. “Camera = view” moves it to your current view.</p>
<h3>Image (PNG)</h3>
<p>Presets: HD 720p, Full HD 1080p, QHD 1440p, 4K, 8K (Pro), portrait 9:16, square or a custom size. Optionally with a transparent background or as an image sequence.</p>
<h3>Film (MP4)</h3>
<p>H.264 video with the quality levels draft, standard, high and maximum, plus resolution, frame rate (24–60 fps) and range. With a frame rate different from the animation, Slaxx3D renders in-between frames for smooth motion.</p>
<h3>Real-time or path tracer</h3>
<ul><li><b>Real-time</b> is very fast and looks like the viewport.</li><li><b>Path tracer</b> computes real light paths: soft shadows, reflections, glass, indirect light. More samples mean less noise but longer render times.</li></ul>` },
    { id: 'stereo', icon: 'glasses', title: '3D films', html: `
<h2>3D films and images (stereo)</h2>
<p>Slaxx3D renders one image per eye and combines them:</p>
<ul>
<li><b>Red/cyan (anaglyph)</b> – for classic red-cyan glasses, keeps colors fairly well.</li>
<li><b>Red/green (anaglyph)</b> – for red-green glasses.</li>
<li><b>Side-by-side</b> – for 3D TVs, VR headsets and projectors. Half width is the TV standard, “full resolution” doubles the width.</li>
<li><b>Top/bottom</b> – like side-by-side, stacked vertically.</li>
</ul>
<p>The <b>eye separation</b> controls depth (default 6.5 cm). The camera’s <b>focus distance</b> (Pro) sets which distance lies exactly on the screen plane.</p>` },
    { id: 'blender', icon: 'blender', title: 'Blender & exchange', html: `
<h2>Export to Blender</h2>
<p>Use <b>Render → Export 3D model</b> to save your scene as <b>GLB</b> (recommended). In Blender: <i>File → Import → glTF 2.0 (.glb/.gltf)</i>.</p>
<ul><li>Exported: objects, hierarchy, joints (as empties), materials, textures, cameras, lights and the <b>animation</b>.</li>
<li><b>OBJ</b> contains shapes only – good for older programs.</li>
<li><b>STL</b> is meant for 3D printing.</li></ul>
<h2>Import</h2>
<p>GLB/glTF, OBJ and STL can be imported, e.g. models from Blender or free 3D platforms. Models that are far too large or too small are scaled to a handy size automatically.</p>` },
    { id: 'file', icon: 'save', title: 'Saving (.s3d)', html: `
<h2>The Slaxx3D format (.s3d)</h2>
<p>Projects are saved as <b>.s3d</b>. The file contains everything: objects, joints, materials, textures, lights, world, animation and render settings, so you can pass it on easily.</p>
<p>Technically, .s3d is gzip-compressed JSON (format “slaxx3d”, version 1). Textures are embedded as data URLs, imported shapes as base64 number arrays. The format is openly documented and can be read by other programs too.</p>
<div class="tip">Slaxx3D regularly saves a backup in the background. After a crash it offers to restore it on the next start.</div>` },
    { id: 'keys', icon: 'keyboard', title: 'Shortcuts', html: '<h2>Keyboard shortcuts</h2>' + keysTable(KEYS_EN) },
    { id: 'history', icon: 'history', title: 'History of 3D graphics', html: '<h2>A short history of 3D graphics</h2><p>From the first line on a screen to path tracing in the browser – the most important milestones and programs:</p>' + hist(HIST_EN) +
      '<p class="note">Programs like LightWave, Cinema 4D and Imagine started on the Amiga. Many ideas from back then – joints, keyframes, ray tracing – live on in Slaxx3D.</p>' }
  ]
};
