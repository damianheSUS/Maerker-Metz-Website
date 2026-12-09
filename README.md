# Relaunch maerker-metz.de

Neues Design für die Website der Schreinerei Märker & Metz GbR, Velbert.
Hell und ruhig, angelehnt an das Original-Logo. Schrift: Inter. Gebaut vor allem für Handys.

**Vorschau:** https://damianhesus.github.io/maerker-metz-website/
(nicht für Google freigegeben: `noindex` und `robots.txt`)

## So läuft die Zusammenarbeit
1. Claude baut Änderungen auf einem eigenen Branch und öffnet einen Pull Request.
2. Du schaust dir den Pull Request an und klickst auf **Merge**.
3. Nach etwa einer Minute ist die Vorschau oben aktualisiert. Am Handy einfach neu laden.

## Inhalt
| Pfad | Was |
|---|---|
| `index.html` | Startseite (HTML, CSS und JS in einer Datei) |
| `img/` | Fotos (WebP), einheitlich nachbearbeitet, und das Logo |
| `fonts/inter.woff2` | Schrift Inter, lokal eingebunden (keine Google-Server, DSGVO) |
| `tools/qa.js` | Automatische Prüfung: 320 bis 1440 px, nichts abgeschnitten, kein seitliches Scrollen, Tippflächen ≥ 44 px, keine JS-Fehler, Menü, Leiste, Formular |

## Prüfen
```
python3 -m http.server 8123 &
QAURL=http://localhost:8123/ node tools/qa.js
```
Braucht Playwright mit Chromium.

## Nächste Schritte
- Unterseiten: KiTa-Welten, Innenausbau, Projekte, Blog-Beitrag, Kontakt, Impressum, Datenschutz
- Danach Umsetzung als WordPress-Theme. Das Theme-ZIP entsteht später automatisch aus diesem Projekt.
