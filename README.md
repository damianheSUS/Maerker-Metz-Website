# Relaunch maerker-metz.de

Neues Design für die Website der Schreinerei Märker & Metz GbR, Velbert.
Schlicht wie eine App: wenig Text, wenige Klicks, helle Flächen mit leichten Schatten. Gebaut vor allem für Handys.

**Vorschau:** https://damianhesus.github.io/Maerker-Metz-Website/
(nicht für Google freigegeben: `noindex` und `robots.txt`)

## So läuft die Zusammenarbeit
1. Claude baut Änderungen auf einem eigenen Branch und öffnet einen Pull Request.
2. Du schaust dir den Pull Request an und klickst auf **Merge**.
3. Nach etwa einer Minute ist die Vorschau oben aktualisiert. Am Handy einfach neu laden.

## Inhalt
| Pfad | Was |
|---|---|
| `index.html` | Startseite (HTML, CSS und JS in einer Datei) |
| `vendor/uicons/` | Icons von Flaticon (Uicons, Stil „Regular Rounded“), nur die benutzten, als kleine Schriftdatei |
| `img/` | Fotos (WebP), einheitlich nachbearbeitet, und das Original-Logo |
| `fonts/inter.woff2` | Schrift Inter, lokal eingebunden (keine Google-Server, DSGVO) |
| `tools/qa.js` | Automatische Prüfung: 320 bis 1440 px, nichts abgeschnitten, kein seitliches Scrollen, Tippflächen ≥ 44 px, nur Inter, höchstens 4 Schriftgrößen, keine JS-Fehler, Tab-Leiste und Formular |

## Gestaltungsregeln
- Eine Schrift: Inter. Vier Größen: 13, 16, 20 px und die große Überschrift oben.
- Icons nur von Flaticon (Uicons Regular Rounded), keine nachgebauten Logos. Das Original-Logo nur oben links.
- Helle Flächen, weiße Karten, leichte Schatten. Blau aus dem Logo nur für Aktionen.
- Kurze Texte, keine Werbesprache. Auf dem Handy eine Tab-Leiste unten statt Menü.

## Icons
Uicons by [Flaticon](https://www.flaticon.com/uicons). Die Lizenz verlangt eine Nennung, sie steht unten auf der Seite und hier. Lizenztext: `vendor/uicons/LICENSE-flaticon.txt`.

## Prüfen
```
python3 -m http.server 8123 &
QAURL=http://localhost:8123/ node tools/qa.js
```
Braucht Playwright mit Chromium.

## Nächste Schritte
- Unterseiten: KiTa-Welten, Innenausbau, Projekte, Blog-Beitrag, Kontakt, Impressum, Datenschutz
- Danach Umsetzung als WordPress-Theme. Das Theme-ZIP entsteht später automatisch aus diesem Projekt.
