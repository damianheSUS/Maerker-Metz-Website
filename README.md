# Relaunch maerker-metz.de

Neues Design für die Website der Schreinerei Märker & Metz GbR, Velbert.
Schlicht wie eine App, aber mit eigener Marke: wenig Text, wenige Klicks, warme helle Flächen, Logoblau und Messing. Gebaut vor allem für Handys.

**Vorschau:** https://damianhesus.github.io/Maerker-Metz-Website/
(nicht für Google freigegeben: `noindex` und `robots.txt`)

## So läuft die Zusammenarbeit
1. Claude baut Änderungen auf einem eigenen Branch und öffnet einen Pull Request.
2. Du schaust dir den Pull Request an und klickst auf **Merge**.
3. Nach etwa einer Minute ist die Vorschau oben aktualisiert. Am Handy einfach neu laden.

## Seiten
Start · Leistungen · Zuhause & Gewerbe (`innenausbau/`) · Kitas (`kita-welten/`) · Projekte mit Filter und 25 Projektseiten · Blog mit 3 Beiträgen · Shop („bald“) · Kontakt mit Anfrage in drei Schritten · Impressum · Datenschutz.
Die Adressen `innenausbau/` und `kita-welten/` sind von der bisherigen Website übernommen, damit Google-Treffer und Lesezeichen weiter funktionieren.

## Inhalt
| Pfad | Was |
|---|---|
| `src/firma.json` | Stammdaten: Telefon, E-Mail, Adresse, Referenzen, Bewertungen (erscheinen erst mit echten Einträgen) |
| `src/projekte.json` | alle Projekte mit Texten und Bildbeschreibungen, Auswahl für die Startseite |
| `src/blog.js` | Blogbeiträge (Entwürfe, bitte gegenlesen) |
| `src/rechtliches/` | Impressum und Datenschutz, übernommen von der bisherigen Website |
| `tools/build.js` | baut alle Seiten aus `src/` (Node, ohne weitere Pakete) |
| `assets/site.css`, `assets/site.js` | Aussehen und Verhalten für alle Seiten, später auch im WordPress-Theme |
| `index.html`, `leistungen/`, `projekte/`, … | **gebaute Seiten, nicht von Hand ändern** |
| `img/p/` | Projektfotos in drei Größen (Kachel 720 px, mittel 800 px, groß bis 1400 px), erzeugt mit `tools/images.py` |
| `img/og.jpg` | Vorschaubild, wenn ein Link geteilt wird (WhatsApp, Facebook, …) |
| `vendor/uicons/` | Icons von Flaticon (Uicons, Stil „Regular Rounded“), nur die benutzten (Liste: `tools/icons.txt`, bauen mit `tools/icons.py`) |
| `fonts/inter.woff2` | Schrift Inter, lokal eingebunden (keine Google-Server, DSGVO) |
| `tools/qa.js` | automatische Prüfung aller Seiten (siehe unten) |

## Ändern und bauen
1. Texte oder Daten in `src/` ändern (oder Aussehen in `assets/`).
2. `node tools/build.js` ausführen: Alle Seiten werden neu erzeugt.
3. Prüfen (siehe unten), dann committen.

Neue Fotos: Originale in einen Ordner legen, in `src/projekte.json` eintragen und `python3 tools/images.py <Ordner> <Logo-PNG>` ausführen.

## Gestaltungsregeln
- Eine Schrift: Inter. Vier Größen: 13, 15, 17 px und die große Überschrift oben (28–38 px).
- Farben: warmes Papierweiß als Grund, Blau aus dem Logo für die Markenflächen (Startkarte, Fußzeile) und Aktionen, **Messing** als einziger Akzent.
- Markenzeichen: die **Anrisslinie** in Messing (unter Überschriften, unter dem aktiven Menüpunkt, auf den blauen Flächen). Sie zieht sich auf, wenn ein Bereich ins Bild kommt.
- Wasserzeichen: die Silhouette des Original-Logos, sehr blass, auf den blauen Flächen (Startkarte, Anfrage-Karten, Fußzeile) und in den Porträt-Platzhaltern. Sie ist aus `logo.jpg` vermessen und wird durch die Vektordatei ersetzt, sobald sie da ist.
- Icons nur von Flaticon (Uicons Regular Rounded), keine nachgebauten Logos. Das Original-Logo nur oben links.
- Weiße Karten mit leichten, blau getönten Schatten. Fotos einheitlich und leicht warm nachbearbeitet.
- Bewegung ruhig und mit Bedeutung: Startkarte hebt sich, Fotos rasten ein, Karten blenden beim Scrollen ein, Hover nur mit Maus, leichte Haptik auf Buttons. Mit „Bewegung reduzieren“ ist alles sofort sichtbar.
- Kurze Texte, keine Werbesprache. Menü immer oben, keine Leiste unten.

## Icons
Uicons by [Flaticon](https://www.flaticon.com/uicons). Die Lizenz verlangt eine Nennung, sie steht unten auf der Seite und hier. Lizenztext: `vendor/uicons/LICENSE-flaticon.txt`.

## Prüfen
```
python3 -m http.server 8123 &
QAURL=http://localhost:8123/ node tools/qa.js
```
Prüft alle Seiten: die Hauptseiten in 9 Breiten von 320 bis 1440 px, Projekt- und Blogseiten in 3 Breiten. Nichts abgeschnitten, kein seitliches Scrollen, Tippflächen ≥ 44 px, nur Inter, höchstens 4 Schriftgrößen, keine JS-Fehler. Dazu je Seite genau eine Hauptüberschrift, Titel, Beschreibung und gültige strukturierte Daten, alle Links und Bilder erreichbar. Auf dem iPhone: Menü, Öffnen immer ganz oben, Projektfilter, Anfrage in drei Schritten (auch mit Tastatur) und „Bewegung reduzieren“. Braucht Playwright mit Chromium.

## Nächste Schritte
- Porträtfotos und echte Zitate von Michael Märker und Claudius Metz (im Moment Platzhalter), Fotos aus der Werkstatt
- Fakten für „Über uns“: seit wann, Meisterbetrieb, Größe des Teams
- Echte Google-Bewertungen (wörtlich, mit Erlaubnis) in `src/firma.json`
- Blogbeiträge gegenlesen
- Impressum und Datenschutz vor dem Start rechtlich prüfen lassen (Verweise auf das TMG sind veraltet, seit Mai 2024 gilt das DDG; die EU-Plattform zur Online-Streitbeilegung gibt es seit Juli 2025 nicht mehr)
- Barwand im Original (Kamera-Datei): das Titelbild ist im Moment aus 893 px Breite mit KI (EDSR, detailtreu) auf das Doppelte vergrößert
- Logo als Vektordatei (SVG, AI, EPS oder PDF) für ein gestochen scharfes Wasserzeichen
- WordPress-Theme für den Start, damit Texte, Projekte und Blog selbst gepflegt werden können
