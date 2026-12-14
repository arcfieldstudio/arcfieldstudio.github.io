// kipppunkt-grafiken.mjs — erzeugt die SVG-Grafiken + Datentabellen des
// Kipppunkt-Artikels AUS kipppunkt-ergebnisse.csv + kipppunkt-annahmen.json.
// Aufruf: node journal/data/kipppunkt-grafiken.mjs   (gibt Fragmente aus)
// Keine handgezeichneten Kurvenwerte: alle Koordinaten folgen den CSV-Werten.
// Farben: Human = türkis durchgezogen/Kreis, Hybrid = ocker gestrichelt/Dreieck,
// Machine = ziegelrot Punkt-Strich/Quadrat (Form + Strich, nicht nur Farbe).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const fmtDE = (n, d = 0) => {
  const [int, frac] = Number(n).toFixed(d).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac ? `${grouped},${frac}` : grouped;
};

export function loadData() {
  const csv = fs.readFileSync(path.join(HERE, 'kipppunkt-ergebnisse.csv'), 'utf8').trim().split(/\r?\n/);
  const head = csv[0].split(',');
  const rows = csv.slice(1).map(l => {
    const v = l.split(','); const o = {};
    head.forEach((h, i) => { o[h] = isNaN(+v[i]) || v[i].trim() === '' ? v[i] : +v[i]; });
    return o;
  });
  const annahmen = JSON.parse(fs.readFileSync(path.join(HERE, 'kipppunkt-annahmen.json'), 'utf8'));
  return { rows, annahmen };
}

const STYLES = {
  'Human-First': { color: '#0E7C8C', dash: '', marker: 'circle' },
  'Hybrid': { color: '#A97B14', dash: 'stroke-dasharray="7 4"', marker: 'triangle' },
  'Machine-First': { color: '#C2502E', dash: 'stroke-dasharray="11 3 2.5 3"', marker: 'square' },
};
function marker(x, y, type, color) {
  if (type === 'circle') return `<circle cx="${x}" cy="${y}" r="5" fill="var(--card-bg)" stroke="${color}" stroke-width="2.5"/>`;
  if (type === 'triangle') return `<polygon points="${x},${y - 6} ${x - 6},${y + 5} ${x + 6},${y + 5}" fill="var(--card-bg)" stroke="${color}" stroke-width="2.2"/>`;
  return `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="var(--card-bg)" stroke="${color}" stroke-width="2.2"/>`;
}

// ---------- G1: Small Multiples Mond | Mars (identische log-Achsen) -------
export function renderG1(rows, annahmen) {
  const W = 1200, H = 680, top = 78, bottom = 560;
  const panels = [
    { body: 'Mond', x0: 86, x1: 556, title: 'Mond — Südpol (Referenz)' },
    { body: 'Mars', x0: 656, x1: 1126, title: 'Mars — Oberfläche (Referenz)' },
  ];
  const support = [10, 30, 100, 300, 1000, 3000, 10000];
  const lx = (m) => Math.log10(m); // 1..4
  const yMin = Math.log10(900), yMax = Math.log10(16000);
  const Y = (v) => bottom - (Math.log10(v) - yMin) / (yMax - yMin) * (bottom - top);
  const yticks = [1000, 2000, 5000, 10000, 15000];
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="kp-g1-title kp-g1-desc" xmlns="http://www.w3.org/2000/svg">`;
  s += `<title id="kp-g1-title">Grafik 1: LEO-Massen-Median je Strategie über der Roboter-Fehlerrate (MTBHI_fault), Mond und Mars</title>`;
  const g = annahmen.gleichstand.find(x => x.paar === 'Machine-First vs Human-First' && x.koerper === 'Mond');
  const gM = annahmen.gleichstand.find(x => x.paar === 'Machine-First vs Human-First' && x.koerper === 'Mars');
  s += `<desc id="kp-g1-desc">Small Multiples mit identischen logarithmischen Achsen. X-Achse: MTBHI_fault in Stunden von 10 bis 10.000 (logarithmisch), Y-Achse: LEO-Masse in Tonnen (logarithmisch). Durchgezogene Linien mit Kreisen = Human-First, gestrichelte Linien mit Dreiecken = Hybrid, Punkt-Strich-Linien mit Quadraten = Machine-First. Schattierte Bänder zeigen p10 bis p90 der Monte-Carlo-Läufe. Es gibt keinen Median-Gleichstand bis 10.000 Stunden: Bei 10.000 Stunden liegt Machine-First am Mond um ${fmtDE(g.delta_pct_bei_10000h, 1)} Prozent und am Mars um ${fmtDE(gM.delta_pct_bei_10000h, 1)} Prozent über Human-First.</desc>`;
  s += `<text x="86" y="34" class="fig-ink" font-size="21" font-weight="650">LEO-Masse (Median) über Roboter-Fehlerrate — kein Gleichstand bis 10.000 h</text>`;
  s += `<text x="86" y="58" class="fig-sub" font-size="15">Linien stückweise linear in log-log zwischen den Stützpunkten · Bänder p10–p90 · Punkte ab 100 h überwiegend Annahme-Szenarien</text>`;
  for (const p of panels) {
    const X = (m) => p.x0 + (lx(m) - 1) / 3 * (p.x1 - p.x0);
    s += `<text x="${p.x0}" y="${top - 12}" class="fig-ink" font-size="17" font-weight="620">${esc(p.title)}</text>`;
    for (const t of yticks) {
      const y = Y(t);
      s += `<line x1="${p.x0}" y1="${y}" x2="${p.x1}" y2="${y}" class="fig-grid"/><text x="${p.x0 - 8}" y="${y + 4}" text-anchor="end" class="fig-sub" font-size="13">${fmtDE(t)}</text>`;
    }
    s += `<line x1="${p.x0}" y1="${top}" x2="${p.x0}" y2="${bottom}" class="fig-axis"/><line x1="${p.x0}" y1="${bottom}" x2="${p.x1}" y2="${bottom}" class="fig-axis"/>`;
    for (const m of support) {
      s += `<text x="${X(m)}" y="${bottom + 22}" text-anchor="middle" class="fig-sub" font-size="13">${fmtDE(m)}</text>`;
    }
    // Bänder (p10-p90) je Strategie
    for (const strat of Object.keys(STYLES)) {
      const pts90 = support.map(m => { const r = rows.find(x => x.koerper === p.body && x.strategie === strat && +x.mtbhI_fault_h === m); return `${X(m)},${Y(r.leo_p90_t)}`; }).join(' ');
      const pts10 = support.map(m => { const r = rows.find(x => x.koerper === p.body && x.strategie === strat && +x.mtbhI_fault_h === m); return `${X(m)},${Y(r.leo_p10_t)}`; }).reverse().join(' ');
      s += `<polygon points="${pts90} ${pts10}" fill="${STYLES[strat].color}" opacity="0.13"/>`;
    }
    // Medianlinien + Marker
    for (const strat of Object.keys(STYLES)) {
      const pts = support.map(m => { const r = rows.find(x => x.koerper === p.body && x.strategie === strat && +x.mtbhI_fault_h === m); return `${X(m)},${Y(r.leo_median_t)}`; });
      s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${STYLES[strat].color}" stroke-width="2.6" ${STYLES[strat].dash}/>`;
      support.forEach((m, i) => { const [x, y] = pts[i].split(',').map(Number); s += marker(x, y, STYLES[strat].marker, STYLES[strat].color); });
      // Direktlabel bei 10.000 h (gestaffelt nach Rang)
      const rMax = rows.find(x => x.koerper === p.body && x.strategie === strat && +x.mtbhI_fault_h === 10000);
      const rank = { 'Human-First': 1, 'Hybrid': 0, 'Machine-First': -1 }[strat];
      const ly = Y(rMax.leo_median_t) + rank * 17;
      s += `<line x1="${X(10000) - 8}" y1="${Y(rMax.leo_median_t)}" x2="${X(10000) - 14}" y2="${ly}" stroke="${STYLES[strat].color}" stroke-width="1.2"/>`;
      s += `<text x="${X(10000) - 18}" y="${ly + 4}" text-anchor="end" class="fig-ink" font-size="14.5" font-weight="600">${strat.split('-')[0]} ${fmtDE(rMax.leo_median_t)} t</text>`;
    }
  }
  // Anmerkung kein Gleichstand (in Mond-Panel oben links, freie Fläche)
  s += `<rect x="98" y="${top + 10}" width="330" height="54" rx="6" class="fig-box"/><text x="110" y="${top + 33}" class="fig-ink" font-size="14.5" font-weight="620">Kein Median-Gleichstand bis 10.000 h</text><text x="110" y="${top + 53}" class="fig-sub" font-size="13">Δ Machine−Human: Mond +${fmtDE(g.delta_pct_bei_10000h, 1)} % · Mars +${fmtDE(gM.delta_pct_bei_10000h, 1)} %</text>`;
  s += `<text x="86" y="${bottom + 52}" class="fig-sub" font-size="14">X: MTBHI_fault je Roboter (h, log) — Feld-Proxy 6–24 h (Carlson &amp; Murphy), ≥24 h Erd-Baggerarbeit (AES) als nächste Anker; &gt;100 h = Annahme-Szenarien ohne Messbasis</text>`;
  s += `<text x="86" y="${bottom + 74}" class="fig-sub" font-size="14">Y: M_LEO in Tonnen (log). Feld-Anker 6–24 h liegen links der gezeigten Stützpunkte; Kurven werden nicht über 10.000 h hinaus extrapoliert.</text>`;
  s += `<text x="86" y="${H - 18}" class="fig-mono">Methode: Monte Carlo N=2.000/Zelle · Seed 20261214 · Φ Mond [10, 16], Mars S0 [${fmtDE(annahmen.phi_mars_herleitung.S0_ohne_ISRU[0], 1)}; ${fmtDE(annahmen.phi_mars_herleitung.S0_ohne_ISRU[1], 1)}] · Daten: kipppunkt-ergebnisse.csv</text>`;
  s += `</svg>`;
  return s;
}
export function renderG1Table(rows, annahmen) {
  const order = ['Human-First', 'Hybrid', 'Machine-First'];
  let h = `<div class="fig-scroll" role="region" aria-label="Datentabelle Grafik 1" tabindex="0"><table class="comparison"><caption>G1-Daten: LEO-Masse (Median, p10, p90) in Tonnen je Stützpunkt (Monte Carlo N=2.000, Seed 20261214)</caption><thead><tr><th scope="col">Körper</th><th scope="col">Strategie</th><th scope="col">MTBHI_fault (h)</th><th scope="col">Median (t)</th><th scope="col">p10 (t)</th><th scope="col">p90 (t)</th><th scope="col">Oberfläche Median (t)</th></tr></thead><tbody>`;
  for (const body of ['Mond', 'Mars']) for (const strat of order) for (const m of [10, 30, 100, 300, 1000, 3000, 10000]) {
    const r = rows.find(x => x.koerper === body && x.strategie === strat && +x.mtbhI_fault_h === m);
    h += `<tr><th scope="row">${body}</th><td>${strat}</td><td>${fmtDE(m)}</td><td>${fmtDE(r.leo_median_t, 1)}</td><td>${fmtDE(r.leo_p10_t, 1)}</td><td>${fmtDE(r.leo_p90_t, 1)}</td><td>${fmtDE(r.oberflaeche_median_t, 1)}</td></tr>`;
  }
  h += `</tbody></table></div>`;
  h += `<div class="fig-scroll" role="region" aria-label="Gleichstand-Tabelle" tabindex="0"><table class="comparison"><caption>Gleichstand je Strategienpaar (Median-Schnitt über stückweise lineare log-log-Verbindung; Anteil aus gepaarten Monte-Carlo-Läufen)</caption><thead><tr><th scope="col">Körper</th><th scope="col">Paar</th><th scope="col">Median-Schnitt (h)</th><th scope="col">Δ bei 10.000 h</th><th scope="col">Überlappung p10–p90 bei MTBHI (h)</th><th scope="col">Anteil Läufe A &lt; B</th></tr></thead><tbody>`;
  for (const g of annahmen.gleichstand) {
    const [a, b] = g.paar.split(' vs ');
    h += `<tr><th scope="row">${g.koerper}</th><td>${esc(g.paar)}</td><td>${g.median_schnitt_h ? fmtDE(g.median_schnitt_h, 1) : 'kein Gleichstand bis 10.000'}</td><td>${a} ${fmtDE(g.median_a_10000h_t)} t vs. ${b} ${fmtDE(g.median_b_10000h_t)} t (${g.delta_pct_bei_10000h > 0 ? '+' : ''}${fmtDE(g.delta_pct_bei_10000h, 1)} %)</td><td>${g['ueberlappungs_stützpunkte_h'].join(', ') || '—'}</td><td>${fmtDE(g.anteil_laeufe_a_kleiner_b, 1)} %</td></tr>`;
  }
  h += `</tbody></table></div>`;
  return h;
}

// ---------- G2: Funktionsvolumen (gestapelt, m³ + %) -----------------------
export function renderG2(annahmen) {
  const vol = annahmen.volumen_ledger;
  const cats = [
    { key: 'druckvolumen_habitat_m3', label: 'Druckvolumen Habitat', fill: '#0E7C8C', tcol: '#FFFFFF' },
    { key: 'eclss_logistik_druck_m3', label: 'ECLSS/Logistik (Druck)', fill: '#9CC3C7', tcol: '#0F1722' },
    { key: 'offene_prozesshuelle_m3', label: 'Offene Prozesshülle', fill: '#CE9A4E', tcol: '#0F1722' },
  ];
  const strats = ['Human', 'Hybrid', 'Machine'];
  const totals = Object.fromEntries(strats.map(s => [s, cats.reduce((a, c) => a + vol[s][c.key], 0)]));
  const maxT = Math.max(...Object.values(totals));
  const W = 1200, H = 430, x0 = 210, x1 = 1030, rowH = 64, yStart = 95;
  const X = (v) => x0 + v / maxT * (x1 - x0);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="kp-g2-title kp-g2-desc" xmlns="http://www.w3.org/2000/svg">`;
  s += `<title id="kp-g2-title">Grafik 2: Funktionsvolumen je Architektur in Kubikmetern und Prozent</title>`;
  s += `<desc id="kp-g2-desc">Gestapelte Balken je Architektur. Anteil jedes Segments am Gesamt-Funktionsvolumen derselben Architektur (Nenner). Druckvolumen Habitat 310 Kubikmeter ist die Bandmitte aus 250 bis 370 Kubikmetern. ECLSS/Logistik-Druckvolumen und offene Prozesshülle sind dokumentierte Modellannahmen, keine Messwerte und keine Bauplanung.</desc>`;
  s += `<text x="86" y="40" class="fig-ink" font-size="21" font-weight="650">Funktionsvolumen je Architektur (Modell-Ledger, m³ und %)</text>`;
  s += `<text x="86" y="64" class="fig-sub" font-size="15">Nenner je Balken = Gesamt-Funktionsvolumen der Architektur · Habitats-Druckvolumen = Bandmitte 310 m³ (Band 250–370 m³)</text>`;
  strats.forEach((strat, i) => {
    const y = yStart + i * (rowH + 26);
    let cx = x0;
    s += `<text x="${x0 - 14}" y="${y + rowH / 2 + 6}" text-anchor="end" class="fig-ink" font-size="17" font-weight="620">${strat}${strat === 'Machine' ? '-First' : strat === 'Human' ? '-First' : ''}</text>`;
    for (const c of cats) {
      const v = vol[strat][c.key], w = X(v) - cx, pct = v / totals[strat] * 100;
      s += `<rect x="${cx}" y="${y}" width="${w}" height="${rowH}" fill="${c.fill}"/>`;
      s += `<text x="${cx + w / 2}" y="${y + rowH / 2 + 6}" text-anchor="middle" font-size="19" font-weight="600" fill="${c.tcol}">${fmtDE(v)} m³ · ${fmtDE(pct, 1)} %</text>`;
      cx += w;
    }
    s += `<text x="${X(totals[strat]) + 12}" y="${y + rowH / 2 + 6}" class="fig-ink" font-size="17" font-weight="620">Σ ${fmtDE(totals[strat])} m³</text>`;
  });
  // Legende
  let lx = x0;
  const ly = yStart + 3 * (rowH + 26) + 18;
  for (const c of cats) {
    s += `<rect x="${lx}" y="${ly}" width="20" height="20" fill="${c.fill}"/><text x="${lx + 28}" y="${ly + 16}" class="fig-ink" font-size="15">${esc(c.label)}</text>`;
    lx += 300;
  }
  s += `<line x1="${x0}" y1="${yStart - 10}" x2="${x0}" y2="${yStart + 3 * (rowH + 26) - 26}" class="fig-axis"/>`;
  s += `<text x="86" y="${H - 34}" class="fig-mono">Schema, keine Bauplanung; Balken = Modellannahmen (Annahmenregister) · Keine Außenmaße abgeleitet — daher kein Maßstabsbalken</text>`;
  s += `<text x="86" y="${H - 12}" class="fig-mono">Quelle: Volumen-Ledger in kipppunkt-annahmen.json</text>`;
  s += `</svg>`;
  return s;
}
export function renderG2Table(annahmen) {
  const vol = annahmen.volumen_ledger;
  const cats = [
    ['druckvolumen_habitat_m3', 'Druckvolumen Habitat'],
    ['eclss_logistik_druck_m3', 'ECLSS/Logistik-Druckvolumen'],
    ['offene_prozesshuelle_m3', 'Offene Prozesshülle'],
  ];
  let h = `<div class="fig-scroll" role="region" aria-label="Datentabelle Grafik 2" tabindex="0"><table class="comparison"><caption>G2-Daten: Funktionsvolumen je Kategorie in m³ und % (Nenner: Gesamt-Funktionsvolumen je Architektur)</caption><thead><tr><th scope="col">Architektur</th>`;
  for (const [, label] of cats) h += `<th scope="col">${label}</th>`;
  h += `<th scope="col">Gesamt</th></tr></thead><tbody>`;
  for (const strat of ['Human', 'Hybrid', 'Machine']) {
    const tot = cats.reduce((a, [k]) => a + vol[strat][k], 0);
    h += `<tr><th scope="row">${strat}-First</th>`;
    for (const [k] of cats) h += `<td>${fmtDE(vol[strat][k])} m³ (${fmtDE(vol[strat][k] / tot * 100, 1)} %)</td>`;
    h += `<td>${fmtDE(tot)} m³ (100 %)</td></tr>`;
  }
  h += `</tbody></table></div><p class="fig-note">Druckseite = Habitat + ECLSS/Logistik. Die offene Prozesshülle ist unpressurisiert (ISRU-/Energie-Prozessumgebung als äquivalentes Hüllvolumen der Modellannahme).</p>`;
  return h;
}

// ---------- G3: Operator-Ort × Latenz (schematischer Streifen) -------------
export function renderG3(annahmen) {
  const { mond, mars } = annahmen.latenz_ledger;
  const W = 1200, H = 330, x0 = 86, x1 = 1114;
  const lo = Math.log10(0.1), hi = Math.log10(604800 * 3); // 0,1 s … 3 Wochen
  const X = (sec) => x0 + (Math.log10(sec) - lo) / (hi - lo) * (x1 - x0);
  const ticks = [[1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h'], [86400, '1 Sol'], [604800, '1 Woche']];
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="kp-g3-title kp-g3-desc" xmlns="http://www.w3.org/2000/svg">`;
  s += `<title id="kp-g3-title">Grafik 3: Operator-Ort und Latenz — Mond und Mars im Zeitvergleich</title>`;
  s += `<desc id="kp-g3-desc">Schematischer Latenzstreifen auf logarithmischer Zeitachse. Mond: Crew lokal ohne Lichtzeit, Erde-Rundreise Lichtzeit 2,6 Sekunden, wirksame Studienhülle 4 bis 8 Sekunden. Mars: Einweg-Lichtzeit 3 bis 22,4 Minuten, Rundreise 6 bis 44,8 Minuten, operativ etwa ein Sol Erd-Planungstakt, Konjunktion-Blackout über Wochen. Die Zonen sind schematisch und ohne Schwellenwerte aus Quellen.</desc>`;
  s += `<text x="86" y="38" class="fig-ink" font-size="21" font-weight="650">Wo sitzt der Operator? Latenz entscheidet über das Regelungsregime</text>`;
  s += `<text x="86" y="62" class="fig-sub" font-size="15">Achse logarithmisch (Sekunden) · Zonen schematisch — keine Schwellenwerte aus Quellen abgeleitet</text>`;
  // Zonen-Hintergründe (schematisch)
  const zones = [[0.1, 30, 'nahe Echtzeit'], [30, 7200, 'Supervisory / move-and-wait'], [7200, 604800 * 3, 'Sol-Takt · Blackouts']];
  for (const [a, b, label] of zones) {
    s += `<rect x="${X(a)}" y="84" width="${X(b) - X(a)}" height="196" class="fig-zone"/><text x="${(X(a) + X(b)) / 2}" y="104" text-anchor="middle" class="fig-sub" font-size="14" font-style="italic">${label}</text>`;
  }
  const rowsDef = [
    { body: 'Mond', y: 150 },
    { body: 'Mars', y: 228 },
  ];
  for (const r of rowsDef) {
    s += `<text x="${x0}" y="${r.y - 14}" class="fig-ink" font-size="17" font-weight="620">${r.body}</text>`;
    s += `<line x1="${x0}" y1="${r.y + 16}" x2="${x1}" y2="${r.y + 16}" class="fig-axis"/>`;
  }
  // Mond-Marker
  const yM = 166;
  s += `<circle cx="${X(0.3)}" cy="${yM}" r="6" fill="#0E7C8C"/><text x="${X(0.3) + 10}" y="${yM + 5}" class="fig-ink" font-size="15">Crew lokal ≈ 0 s</text>`;
  s += `<rect x="${X(mond.wirksame_huelle_s[0])}" y="${yM - 7}" width="${X(mond.wirksame_huelle_s[1]) - X(mond.wirksame_huelle_s[0])}" height="14" fill="#A97B14"/><text x="${X(mond.wirksame_huelle_s[1]) + 10}" y="${yM + 5}" class="fig-ink" font-size="15">Erde wirksam ${mond.wirksame_huelle_s[0]}–${mond.wirksame_huelle_s[1]} s (Hülle) · Licht-Rundreise ${fmtDE(mond.erd_rundreise_licht_s, 1)} s</text>`;
  // Mars-Marker
  const yA = 244;
  s += `<rect x="${X(mars.einweg_min[0] * 60)}" y="${yA - 7}" width="${X(mars.einweg_min[1] * 60) - X(mars.einweg_min[0] * 60)}" height="14" fill="#0E7C8C"/><text x="${X(mars.einweg_min[0] * 60)}" y="${yA - 14}" class="fig-ink" font-size="15">Einweg ${fmtDE(mars.einweg_min[0], 1)}–${fmtDE(mars.einweg_min[1], 1)} min</text>`;
  s += `<rect x="${X(mars.rundreise_min[0] * 60)}" y="${yA + 22}" width="${X(mars.rundreise_min[1] * 60) - X(mars.rundreise_min[0] * 60)}" height="14" fill="#C2502E"/><text x="${X(mars.rundreise_min[0] * 60)}" y="${yA + 56}" class="fig-ink" font-size="15">Rundreise ${fmtDE(mars.rundreise_min[0], 1)}–${fmtDE(mars.rundreise_min[1], 1)} min</text>`;
  s += `<circle cx="${X(86400)}" cy="${yA}" r="6" fill="#0F1722"/><text x="${X(86400) + 10}" y="${yA + 5}" class="fig-ink" font-size="15">~1 Sol Erd-Planungstakt</text>`;
  s += `<rect x="${X(604800)}" y="${yA - 7}" width="${x1 - X(604800)}" height="14" fill="#8A9A9D" opacity="0.55"/><text x="${X(604800) + 8}" y="${yA - 14}" class="fig-ink" font-size="15">Konjunktion: wochenlang</text>`;
  // Achse
  for (const [v, label] of ticks) {
    s += `<line x1="${X(v)}" y1="288" x2="${X(v)}" y2="296" class="fig-axis"/><text x="${X(v)}" y="314" text-anchor="middle" class="fig-sub" font-size="13">${label}</text>`;
  }
  s += `<text x="86" y="${H - 4}" class="fig-mono">Werte: Latenz-Ledger in kipppunkt-annahmen.json (Mond 2,6 s RT · 4–8 s Hülle; Mars 54,6–400,2 Mio. km)</text>`;
  s += `</svg>`;
  return s;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rows, annahmen } = loadData();
  console.log('===G3==='); console.log(renderG3(annahmen));
  console.log('===G1==='); console.log(renderG1(rows, annahmen));
  console.log('===G1TABLE==='); console.log(renderG1Table(rows, annahmen));
  console.log('===G2==='); console.log(renderG2(annahmen));
  console.log('===G2TABLE==='); console.log(renderG2Table(annahmen));
}
