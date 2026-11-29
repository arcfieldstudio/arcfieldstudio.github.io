# Arcfield Studio & Werk — Website (`arcfield.studio`)

Statischer Portfolio-Hub und Google-Play-Closed-Beta-Auftritt für **Arcfield Studio**, **Normwerk**, **Architektur-Portfolio** und **Journal** – gehostet auf **GitHub Pages** unter der Custom Domain `arcfield.studio`.

---

## 1. Zentrale Infrastruktur & Zugänge (Referenz)

| Dienst | Wert / Einstellung | Hinweis |
|---|---|---|
| **Domain** | `arcfield.studio` (Name.com, GitHub Student Pack) | Läuft bis 28. Nov. 2027 (Verlängerung rechtzeitig prüfen) |
| **Geschäfts-E-Mail** | `hello@arcfield.studio` (Zoho Mail Free) | Aktiver Kontakt auf allen Seiten |
| **Hosting** | GitHub Pages (`arcfieldstudio/arcfieldstudio.github.io`, Branch `main`) | `CNAME` enthält `arcfield.studio`; *Enforce HTTPS* aktivieren |
| **Beta-Formular** | Web3Forms (`https://api.web3forms.com/submit`) | Öffentlicher Form-Key: `669e6ee3-7eea-47da-9ecd-73e93f398837` |
| **Kurz-URL Beta** | `https://arcfield.studio/gametest` | Leitet direkt auf `/iron-grid-tactics.html#beta-anmeldung` weiter |
| **Datenschutz-URL** | `https://arcfield.studio/privacy.html` | Verlinkt in Play Console und direkt im Hauptmenü von *Iron Grid Tactics* |
| **Normwerk Web-App** | `https://arcfield.studio/normwerk/` | Statischer Vite-Build (`npx vite build --base=./`), 100 % clientseitig |
| **Android-Paket (IGT)** | `com.arcfieldstudio.irongridtactics` (`versionCode 4`, `v1.0.0`) | Signiertes `.aab` aus `iron-grid-tactics` |

---

## 2. Seitenstruktur

- `index.html` — Zentraler 4-Bereiche-Hub (Arcfield Studio + Live-Status, Normwerk, Architektur-Portfolio, Journal) inkl. Dark/Light-Mode-Toggle.
- `iron-grid-tactics.html` — Eigene Projekt- und Google-Play-Closed-Beta-Seite mit 3D-Karten-Galerie, Live-Beta-Tracker und aktivem Web3Forms-Formular.
- `gametest/index.html` — Kurz-URL-Weiterleitung auf `iron-grid-tactics.html#beta-anmeldung`.
- `normwerk/` — Gebaute statische Web-App von Normwerk (M1–M7: DIN-Normrechner, GeoJSON→CAD, 3D-Druck-STL, CAD-Aufräumen, STL-Crop/Repair).
- `privacy.html` — Zweisprachige Datenschutzerklärung (DE / EN) für *Iron Grid Tactics*, *Circuit Atlas*, Beta-Anmeldung (Web3Forms) und GitHub Pages.
- `impressum.html` — Impressum gemäß § 5 DDG.
- `data/status.json` — Zentrale Datenquelle für Live-Status-Board, Projektkarten, Beta-Fortschritt (`tester_aktuell`, `tage_aktuell`) und Google-Play-Opt-in-Link (`play_opt_in_url`).
- `CNAME` — Custom Domain `arcfield.studio` für GitHub Pages.

---

## 3. Live-Fortschritt & Normwerk aktualisieren

### Live-Status / Beta-Fortschritt pflegen
Nur `data/status.json` bearbeiten und auf `main` pushen – Startseite und Beta-Seite aktualisieren sich automatisch:
- `beta.tester_aktuell` und `beta.tage_aktuell` hochzählen
- `beta.play_opt_in_url` eintragen, sobald der Closed-Beta-Track in der Google Play Console steht (schaltet den Button auf `iron-grid-tactics.html` automatisch frei)

### Normwerk neu bauen & aktualisieren
```powershell
Set-Location "C:\Users\nicos\OneDrive - Arcfield Studio\04 code\normwerk"
npx vite build --base=./
Remove-Item -Recurse -Force "..\arcfield-website\normwerk" -ErrorAction SilentlyContinue
Copy-Item -Recurse ".\dist" "..\arcfield-website\normwerk"
```

---

## 4. DNS-Einstellungen bei Name.com für GitHub Pages

Für `arcfield.studio` folgende DNS-Records setzen (Zoho-MX/TXT-Records dabei **unverändert** lassen!):

| Typ | Host | Antwort / Ziel |
|---|---|---|
| `A` | *(leer / `@`)* | `185.199.108.153` |
| `A` | *(leer / `@`)* | `185.199.109.153` |
| `A` | *(leer / `@`)* | `185.199.110.153` |
| `A` | *(leer / `@`)* | `185.199.111.153` |
| `CNAME` | `www` | `arcfieldstudio.github.io` |

---

## 5. Offene manuelle Schritte vor Livegang & Play-Beta

1. **Ladungsfähige Anschrift eintragen:** In `impressum.html` und `privacy.html` (DE + EN) den Platzhalter `TODO: [STRASSE HAUSNUMMER, PLZ ORT, GERMANY]` durch deine echte Anschrift ersetzen (und ggf. Register/USt-IdNr.-Zeilen im Impressum entfernen, falls nicht vorhanden).
2. **GitHub Pages live schalten:**
   - GitHub-Organization `arcfieldstudio` + öffentliches Repo `arcfieldstudio.github.io` anlegen.
   - Diesen Ordner auf `main` pushen (`git remote add origin https://github.com/arcfieldstudio/arcfieldstudio.github.io.git && git push -u origin main`).
   - Unter **Settings → Pages**: Source = Branch `main` (`/ (root)`), Custom Domain `arcfield.studio` prüfen, **Enforce HTTPS** aktivieren.
   - Kurz testen: `https://arcfield.studio/`, `/gametest`, `/iron-grid-tactics.html`, `/normwerk/`, `/privacy.html` sowie eine Test-Anmeldung im Beta-Formular an `hello@arcfield.studio`.
3. **Finales `.aab` bauen & Google Play Closed Beta starten:**
   - In `iron-grid-tactics`: `npm run android:aab` ausführen (`com.arcfieldstudio.irongridtactics`, `versionCode 4`, Privacy-Link `https://arcfield.studio/privacy.html` im Hauptmenü).
   - In der Google Play Console: `.aab` hochladen, Datenschutzerklärung `https://arcfield.studio/privacy.html` verknüpfen, Data-Safety-Formular ausfüllen (App: keine Datenerhebung; Website-Beta-Formular freiwillig per Einwilligung), Closed-Beta-Track + Google Group anlegen.
   - Generierten Opt-in-Link in `data/status.json` (`beta.play_opt_in_url`) eintragen, pushen und 15–18 Tester:innen einladen.
