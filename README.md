# Arcfield Studio & Werk — Website (`arcfield.studio`)

Statischer Portfolio-Hub und Google-Play-Alpha-Auftritt für **Arcfield Studio**, **Normwerk**, **Architektur-Portfolio** und **Journal** – gehostet auf **GitHub Pages** unter der Custom Domain `arcfield.studio`.

---

## 1. Zentrale Infrastruktur & Zugänge (Referenz)

| Dienst | Wert / Einstellung | Hinweis |
|---|---|---|
| **Domain** | `arcfield.studio` (Name.com, GitHub Student Pack) | Läuft bis 28. Nov. 2027 (Verlängerung rechtzeitig prüfen) |
| **Geschäfts-E-Mail** | `hello@arcfield.studio` (Zoho Mail Free) | Aktiver Kontakt auf allen Seiten |
| **Hosting** | GitHub Pages (`arcfieldstudio/arcfieldstudio.github.io`, Branch `main`) | `CNAME` enthält `arcfield.studio`; *Enforce HTTPS* aktivieren |
| **Alpha-Formular** | Web3Forms (`https://api.web3forms.com/submit`) | Öffentlicher Form-Key: `669e6ee3-7eea-47da-9ecd-73e93f398837` |
| **Alpha-Seite** | https://arcfield.studio/alpha/ | Spiel wählen, Informationen zu beiden Spielen und sichtbares Anmeldeformular |
| **X-Kurzlinks** | https://arcfield.studio/atlas · https://arcfield.studio/irongrid | Leiten zu Circuit Atlas bzw. Iron Grid Tactics; UTM-Werte bleiben erhalten |
| **Legacy-URL** | https://arcfield.studio/beta/ | Leitet auf `/alpha/` weiter |
| **Datenschutz-URL** | `https://arcfield.studio/privacy.html` | Verlinkt in Play Console und direkt im Hauptmenü von *Iron Grid Tactics* |
| **Normwerk Web-App** | `https://normwerk.arcfield.studio/` | Eigenes GitHub-Pages-Repo `arcfieldstudio/normwerk` (`normwerk/dist` inkl. `CNAME`) |
| **Android-Paket (IGT)** | com.local.irongridtactics · v1.1.0 · versionCode 7 | Google-Play-Closed-Test |
| **Android-Paket (Circuit Atlas)** | com.arcfieldstudio.circuitatlas · v1.0.1 · versionCode 2 | Google-Play-Closed-Test aktiv; Opt-in-Link auf Projektseite |

---

## 2. Seitenstruktur

- `index.html` / `index-en.html` — Deutscher und englischer Studio-Hub als **kompakte Projektübersicht**: kleiner Hero mit Claim, Beschreibung und den CTAs „Projekte entdecken“ / „Alpha anmelden“, danach ein einheitliches Grid gleich großer Karten. Jede Karte zeigt Nummer, Name, Kategorie-Pill, einzeilige Beschreibung, Status und Link. Die frühere große Spiele-Bühne mit zwei überdimensionalen Game-Kacheln wurde bewusst entfernt; Spiele sind jetzt eine Kategorie unter vielen. Die bevorzugte Sprache wird weiterhin aus der Browser-Sprache oder dem gespeicherten Sprachwunsch gewählt; der Sprachschalter bleibt jederzeit verfügbar.
  - Karten: Iron Grid Tactics, Circuit Atlas, Normwerk, Portfolio, Factual Horizons, Wallpaper & Windows-Icon-Sets, Pocketcore und Circuit Isles. Pocket Core ist **live verlinkt** (`pocket-core/`, 3D-PWA direkt im Browser spielbar). Für Circuit Isles gibt es derzeit keine Karte und keine Live-URL auf der Startseite.
  - Der schmale Status-Streifen mit `data-stand` bleibt erhalten, damit `app.js` / `data/status.json` weiterhin funktionieren; `data/status.json` selbst wurde nicht verändert.
- `wallpaper/index.html` — Kuratierte Vorschau der vier Desktop-Stile **Brutalist, Cosmic Silver, Observatory und Obsidian** inklusive Windows-Icon-Sets und Cursorn. Keine Downloads und keine externen Links; nur die kleine Übersichtsgrafik und die vier Mockups liegen unter `assets/wallpaper/`. Die große Wallpaper-Sammlung (ca. 510 MB) und alle Generierungs-Skripte bleiben bewusst außerhalb dieses Repos unter `04 code\wallpaper`.
- `assets/pocketcore/icon-512.png` — Kleines Vorschaubild für die Pocket-Core-Karte, kopiert aus `pocketcore/dist/icons/`. Die spielbare PWA liegt unter `pocket-core/` und ist von der Startseite live verlinkt.
- iron-grid-tactics.html / iron-grid-tactics-en.html — aktuelle v1.1.0-Screenshots, Roadmap, Play-Tracker und Anmeldung.
- `assets/igt-v1.1/current-fortress.png` und `current-industrial-siege.png` — aktuelle Gameplay-Aufnahmen direkt aus dem laufenden Spiel-Build; ältere Werbegrafiken werden nicht als aktueller Spielstand verwendet.
- `assets/circuit-atlas/weekend-briefing.png`, `race-diorama.png` und `weather-radar.png` — direkte Android-Screenshots aus Version 1.0.1 ohne nachträgliche Text-Overlays.
- `alpha/index.html` / `alpha/alpha.js` — Alpha-Seite mit Sprachumschalter für Deutsch, Englisch, Französisch, Spanisch, Hindi, Chinesisch und Japanisch; gemeinsame Spielauswahl, Infoseiten und Web3Forms-Anmeldeformular.
- `beta/index.html` — Weiterleitung von der alten URL `/beta/` auf `/alpha/`.
- `atlas/index.html` und `irongrid/index.html` — kurze X-Einstiege mit UTM-erhaltender Weiterleitung auf die englischen Spielseiten.
- `normwerk/` — Gebaute statische Web-App von Normwerk (M1–M7: DIN-Normrechner, GeoJSON→CAD, 3D-Druck-STL, CAD-Aufräumen, STL-Crop/Repair).
- `privacy.html` — Zweisprachige Datenschutzerklärung (DE / EN) für *Iron Grid Tactics*, *Circuit Atlas*, Alpha-Anmeldung, GitHub Pages und Alpha-Anmeldung.
- `impressum.html` / `impressum-en.html` — Deutsches Impressum gemäß § 5 DDG und englische Übersetzung.
- data/status.json — getrennte Play-Opt-in- und 14-Tage-Zähler je Spiel.
- `CNAME` — Custom Domain `arcfield.studio` für GitHub Pages.

---

## 3. Live-Fortschritt & Normwerk aktualisieren

### Live-Status / Alpha-Fortschritt pflegen
Die Zähler pro Spiel stehen in data/status.json unter betas.iron-grid-tactics und betas.circuit-atlas.
- tester_aktuell zählt bestätigte Google-Play-Opt-ins, nicht Website-Anfragen.
- tage_aktuell erfasst die Tage, an denen mindestens 12 Tester durchgehend im Test angemeldet sind.
- play_opt_in_url schaltet den direkten Play-Link auf der Projektseite frei, sobald der Test dort veröffentlicht ist.
### Normwerk neu bauen & aktualisieren
```powershell
Set-Location "..\normwerk"
npx vite build --base=./
Remove-Item -Recurse -Force "..\arcfield-website\normwerk" -ErrorAction SilentlyContinue
Copy-Item -Recurse ".\dist" "..\arcfield-website\normwerk"
```

---

## 4. DNS-Einstellungen bei Name.com für GitHub Pages

Die Domain und DNS-Verwaltung liegen bei Name.com; das kostenlose Zoho-Mail-Postfach bleibt bestehen. Für `arcfield.studio` folgende Website-Records setzen (Zoho-MX/TXT-Records dabei **unverändert** lassen!):

| Typ | Host | Antwort / Ziel |
|---|---|---|
| `A` | *(leer / `@`)* | `185.199.108.153` |
| `A` | *(leer / `@`)* | `185.199.109.153` |
| `A` | *(leer / `@`)* | `185.199.110.153` |
| `A` | *(leer / `@`)* | `185.199.111.153` |
| `CNAME` | `www` | `arcfieldstudio.github.io` |

---

## 5. Aktueller Release- und Alpha-Test-Ablauf

- Website-Änderungen werden über main auf GitHub Pages veröffentlicht.
- Die Alpha-Formulare senden Anfragen über Web3Forms an das Zoho-Mail-Postfach. Google-Play-Adressen werden anschließend manuell in der jeweiligen Tester-Liste freigeschaltet.
- Eine Website-Anfrage zählt nicht als Play-Opt-in. Tester müssen dem offiziellen Google-Play-Test beitreten und mindestens 14 Tage angemeldet bleiben.
- Circuit Atlas v1.0.1 (versionCode 2) ist im Google-Play-Closed-Test aktiv; der Web-Opt-in-Link ist auf der Projektseite verfügbar.
- Das öffentliche Zieldatum beider Spiele ist vorläufig der 15. Januar 2027 und hängt vom Testverlauf sowie der Google-Play-Prüfung ab.

## 6. Website-Analytics

Die Website läuft ausschließlich statisch über GitHub Pages; dafür gibt es hier keinen eigenen Endpunkt, der Seitenaufrufe, Verweildauer oder Klicks zentral sammeln könnte. GitHub Insights zeigt den [Repository-Traffic der letzten 14 Tage](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository) (Besuche, Verweise und populäre Repository-Inhalte), aber keine Verweildauer oder Anmeldungen auf `arcfield.studio`. Ein Website-Tracking wird in dieser rein statischen Bereitstellung nicht eingebaut.

Alpha-Anmeldungen treffen weiterhin über Web3Forms im Postfach ein; diese Anmeldungen sind die verlässliche Zählung tatsächlicher Tester-Anfragen.
