// kipppunkt-modell.mjs — Autonomie-Kipppunkt Mond/Mars, reproduzierbares Massenmodell
// ============================================================================
// Laufzeit: Node.js (stdlib only, keine Zusatzpakete):  node journal/data/kipppunkt-modell.mjs
// Hinweise: Auf der Erstellungsmaschine war kein lauffähiges Python verfügbar
// (nur WindowsApps-Stub), daher Node-stdlib-Äquivalent mit festem Seed. Die
// Modellgleichungen sind sprachunabhängig im Kopfkommentar dokumentiert.
//
// REFERENZ JE KÖRPER (getrennt Mond-Südpol / Mars-Oberfläche):
//   N_Crew = 10 Personen, T = 5 Jahre Oberflächenbetrieb = 18.250 Personen-Tage,
//   P = 100 kW Dauerleistung, Druckvolumen Habitat V = 250–370 m³.
//
// STRATEGien:
//   Human-First : Crew baut/wartet lokal, Roboter lokal teleoperiert (Crew vor Ort).
//   Hybrid      : Mond = Erd-Teleoperation + Supervisory; Mars = Crew-lokal-Teleoperation
//                 + Erd-Sol-Planung (Operator-Ort-Matrix, s. Artikel/JSON).
//   Machine     : 3 Jahre unbemannte Vorbereitung [ANNAHME], Roboter bauen Schild/Anlagen,
//                 danach Crew in Kapseln, Wartung Peer-Reparatur + Supervisory
//                 (Mars: ohne Erd-Echtzeit). Zeithorizont Roboter = 8 Jahre.
//
// MASSEN-LEDGER (Oberflächenmasse M_surface, Tonnen):
//   M_LEO = Σ_leg Φ_Körper · M_leg                      (Φ getrennt Mond/Mars)
//   Energie (fix, alle Strategien): Fission 100 kW = 12,5 t (125 kg/kW inkl. 20 % MGA).
//   Nahrung      = PD · r_food                          PD = 18.250 Personen-Tage
//   Wasser-Makeup= PD · 3,977 kg/p/d · (1 − Closure_W)  Throughput-Basis = Netto-Intake
//   O2-Makeup    = PD · r_O2 · (1 − Recovery_O2)        metabolische Basis
//   Habitat      = N_Crew · m_Habitat,p · Redundanz(Strat.)
//   Schild       = ISRU-bewegt → LEO-Masse 0; Roboter-Stunden = Schildtonnen / Produktivität
//                  A(V) aus Zylindergeometrie: A = 2V/r + πr²  (r = 3,5 m [ANNAHME])
//   Flotte       = N_Roboter · m_Roboter · (1 + Spares-Anteil(MTBHI))
//   Reparatur-Spares = (H_Demand / MTBHI_fault) · m_Spare/Reparatur
//   Verschleiß-Spares = Schildtonnen · Verschleißrate
//   H_Demand (Roboter-Stunden) = Schild-Stunden + Montage-Anteil + Betriebsstunden
//   Verfügbarkeit A = MTBHI / (MTBHI + MTTR_eff);  A_eff = A · (1 − f_CC)
//   Flottengröße: kleinstes N ≥ ceil(R/A_eff) mit  P(Binom(N, A_eff) ≥ ceil(R)) ≥ 0,90
//                 (Bereitschaftsziel 90 %; R = H_Demand / (H_Fenster · Duty) = mittlere
//                  gleichzeitig benötigte Roboterzahl)
//   MTTR_eff: Human=lokal Crew; Hybrid-Mond=Crew·Delay-Faktor (4–8 s-Hülle modelliert);
//             Hybrid-Mars=Crew-lokal + Sol-Queue (Kalender); Machine=p·Peer+(1−p)·(Erd/Capsule)
//
// MONTE CARLO: N = 2000 Läufe je (Körper × Strategie × Stützpunkt), Seed 20261214
// (Mulberry32). Parameter = uniforme/loguniforme Verteilungen über den im
// Annahmen-JSON gelisteten Bändern. Stützpunkte MTBHI_fault =
// 10, 30, 100, 300, 1000, 3000, 10000 h (log). KEINE Extrapolation > 10.000 h.
// Gepaar(te) Läufe: gemeinsame Parameter werden je (Körper, Stützpunkt, Lauf)
// einmal gezogen und für alle drei Strategien verwendet (Anteil-Berechnung).
//
// Φ-ABLEITUNG: Mond Φ = (10–16 Starts × 100 t)/100 t = [10, 16] (PROXY-Ableitung,
// aggregierter Kampagnen-Treibstoff 1.200–1.600 t als Quercheck). Mars Φ aus der
// Raketengleichung exp(ΣΔv/(Isp·g0)) · Strukturfaktor: S0 (kein ISRU) ≈ [12,7; 59,9],
// mit S2-Rückflugbetankung ≈ [4,2; 10,9] (Sensitivität, nicht MC-Basis).
// ISRU-Basis S0; S1/S2/S3 (Solar) nur als deterministische Sensitivitäten im JSON.
//
// AUSGABE: kipppunkt-ergebnisse.csv (Median/p10/p90 LEO-t je Zelle) +
//          kipppunkt-annahmen.json (Parameter, Φ-Herleitung, Sensitivitäten,
//          Volumen- und Latenz-Ledger, Gleichstand, Asserts).
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEED = 20261214;
const N_MC = 2000;
const CREW = 10, YEARS_CREW = 5, PD = 18250, KW = 100;
const SUPPORT = [10, 30, 100, 300, 1000, 3000, 10000];
const BODIES = ['Mond', 'Mars'];
const STRATEGIES = ['Human-First', 'Hybrid', 'Machine-First'];

// --- deterministisches RNG (Mulberry32) -----------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED);
const U = (lo, hi) => lo + rng() * (hi - lo);
const logU = (lo, hi) => Math.exp(U(Math.log(lo), Math.log(hi)));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// --- Φ-Herleitung (deterministische Ecken) --------------------------------
const g0 = 9.80665;
function phiMarsCorners() {
  const ve = (isp) => isp * g0;
  const struct = [1.3, 2.0]; // ANNAHME Struktur-/Trockenmassenzuschlag
  const dvOut = [4400, 5500], dvRet = [4100, 5500]; // m/s, ANNAHME-Bänder (Szenarien)
  const e = (dv, isp, s) => Math.exp(dv / ve(isp)) * s;
  return {
    S2_min: e(dvOut[0], 380, struct[0]), S2_max: e(dvOut[1], 330, struct[1]),
    S0_min: e(dvOut[0] + dvRet[0], 380, struct[0]), S0_max: e(dvOut[1] + dvRet[1], 330, struct[1]),
    ispBand: [330, 380], dvOut, dvRet, strukturfaktor: struct,
  };
}
const PHI_MARS = phiMarsCorners();
const PHI_MOND_BAND = [10, 16]; // (10–16 × 100 t)/100 t, PROXY-Ableitung

// --- Verfügbarkeit / Flottengröße -----------------------------------------
function binomPGE(n, p, k) {
  if (k <= 0) return 1;
  if (p <= 0) return 0;
  // PMF-Rekurrenz ab x=0
  let pmf = Math.pow(1 - p, n), cdfBelow = pmf;
  for (let x = 1; x < k; x++) { pmf *= ((n - x + 1) / x) * (p / (1 - p)); cdfBelow += pmf; }
  return clamp(1 - cdfBelow, 0, 1);
}
function fleetSize(R, Aeff) {
  const needAvg = Math.max(1, Math.ceil(R / Math.max(Aeff, 1e-9)));
  const needConc = Math.max(1, Math.ceil(R));
  for (let n = needAvg; n <= needAvg + 80; n++) {
    if (binomPGE(n, Aeff, needConc) >= 0.90) return n;
  }
  return needAvg + 80;
}

// --- Parameterziehung ------------------------------------------------------
function drawShared(body) {
  const V = U(250, 370);                       // m³, BELEGT/PROXY (NASA 25–37 m³/Person)
  const r = 3.5;                               // m Zylinderradius [ANNAHME]
  const A = 2 * V / r + Math.PI * r * r;       // m² zu schildende Fläche [Modellegeometrie]
  const thick = body === 'Mond' ? U(2, 3) : U(1.5, 2.2);
  const dens = body === 'Mond' ? 1500 : U(1000, 1500); // kg/m³ (Mars: ANNAHME-Band)
  const schild_t = A * thick * dens / 1000;
  return {
    food_rate: U(1.83, 2.77),                  // kg/p/d, BELEGT-Range (BVAD/ISS)
    water_closure: U(0.935, 0.98),             // BELEGT-Anker Restart 93,5 % bis Demo 98 %
    o2_rate: U(0.84, 0.895),                   // kg/p/d, BELEGT (BVAD Rev2)
    o2_recovery: U(0.47, 0.75),                // BELEGT-IST 47 % bis Ziel 75 %
    habitat_vol: V, schild_area_m2: A, schild_t,
    habitat_base_pp: U(2800, 6000),            // kg/Person, PROXY (DRA5/DSH-Band)
    assembly_hours: U(6000, 18000),            // ANNAHME
    shield_prod: U(5, 15),                     // t/h je Roboter, ANNAHME (AES-Proxy-Label)
    duty: U(0.35, 0.60),                       // ANNAHME
    robot_mass_t: U(0.5, 3.0),                 // ANNAHME (keine Quelle)
    spare_per_repair_t: U(0.01, 0.06),         // ANNAHME
    wear_frac: U(0.001, 0.004),                // t/t bewegt, ANNAHME
    cc_frac: U(0, 0.20),                       // ANNAHME Common-Cause-Spanne
    phi: body === 'Mond' ? U(...PHI_MOND_BAND) : U(PHI_MARS.S0_min, PHI_MARS.S0_max),
    mttr_human: logU(2, 16),                   // h, ANNAHME (lokale Crew-Reparatur)
    delay_eff_s: U(4, 8),                      // s, Studienhülle (Seo/NASA-LTV-Anker)
  };
}
function drawStrategy(body, strat) {
  const s = {};
  if (strat === 'Human-First') {
    s.redundancy = 1.0; s.robot_share = U(0.15, 0.35); s.ops_h = U(2000, 6000);
    s.mtbhi_build = logU(24, 240);
  } else if (strat === 'Hybrid') {
    s.redundancy = U(1.05, 1.20); s.robot_share = U(0.55, 0.75); s.ops_h = U(4000, 10000);
    s.mtbhi_build = logU(48, 500);
  } else {
    s.redundancy = U(1.10, 1.30); s.robot_share = U(0.90, 1.0); s.ops_h = U(6000, 14000);
    s.mtbhi_build = logU(100, 1000);
  }
  s.sol_queue_h = U(12, 48);                   // Mars Hybrid: Erd-Sol-Planung (Kalender)
  s.crew_wait_h = U(24, 168);                  // Mars Machine: Crew-Eingriffs-Wartezeit
  s.mttr_peer = logU(4, 24);                   // Machine: Peer-Reparaturdauer
  s.p_peer = U(0.50, 0.85);                    // Machine: Anteil peer-reparierbar
  return s;
}
const delayFactor = (d) => 1.39 + (d - 1.5) * ((1.74 - 1.39) / 1.5); // Seo-Anker, lineares Modell [ANNAHME]

function compute(body, strat, mtbf, sh, st) {
  const years = strat === 'Machine-First' ? 8 : 5; // 3 a Vorbereitung + 5 a Betrieb
  const df = delayFactor(sh.delay_eff_s);
  let mttrEff, operatorHFactor;
  if (strat === 'Human-First') { mttrEff = sh.mttr_human; operatorHFactor = sh.mttr_human; }
  else if (strat === 'Hybrid') {
    if (body === 'Mond') { mttrEff = sh.mttr_human * df; operatorHFactor = sh.mttr_human * df; }
    else { mttrEff = sh.mttr_human + st.sol_queue_h; operatorHFactor = sh.mttr_human; }
  } else {
    if (body === 'Mond') mttrEff = st.p_peer * st.mttr_peer + (1 - st.p_peer) * sh.mttr_human * df;
    else mttrEff = st.p_peer * st.mttr_peer + (1 - st.p_peer) * st.crew_wait_h;
    operatorHFactor = strat === 'Machine-First'
      ? (body === 'Mond' ? sh.mttr_human * df : sh.mttr_human) : sh.mttr_human;
  }
  const A = mtbf / (mtbf + mttrEff);
  const Aeff = A * (1 - sh.cc_frac);
  const Hwindow = years * 8766 * sh.duty;
  const Hdem = sh.schild_t / sh.shield_prod + sh.assembly_hours * st.robot_share + st.ops_h;
  const R = Hdem / Hwindow;
  const nFleet = fleetSize(R, Aeff);
  const sparesFrac = clamp(150 / mtbf, 0.02, 0.35);
  const flotte_t = nFleet * sh.robot_mass_t * (1 + sparesFrac);
  const reparaturen = Hdem / mtbf;
  const legs = {
    energie_t: 12.5,
    nahrung_t: PD * sh.food_rate / 1000,
    wasser_makeup_t: PD * 3.977 * (1 - sh.water_closure) / 1000,
    o2_makeup_t: PD * sh.o2_rate * (1 - sh.o2_recovery) / 1000,
    habitat_t: CREW * sh.habitat_base_pp * st.redundancy / 1000,
    flotte_t,
    reparatur_spares_t: reparaturen * sh.spare_per_repair_t,
    verschleiss_spares_t: sh.schild_t * sh.wear_frac,
  };
  const surface_t = Object.values(legs).reduce((a, b) => a + b, 0);
  // Operator-Stunden (Human Tax): Eskalationen × Eingriffsdauer; Machine nur Nicht-Peer-Anteil
  const events = Hdem / st.mtbhi_build;
  const humanEvents = strat === 'Machine-First' ? events * (1 - st.p_peer) : events;
  const operator_h = humanEvents * operatorHFactor;
  return { leo_t: sh.phi * surface_t, surface_t, legs, nFleet, operator_h, Hdem, Aeff, mttrEff };
}

// --- Sanity-Asserts ---------------------------------------------------------
function assert(cond, msg) { if (!cond) { console.error('ASSERT FAIL:', msg); process.exit(1); } }
assert(Math.abs(PD * 2.39 / 1000 - 43.6) < 0.1, 'Nahrung 43.6 t bei 2.39');
assert(PD * 0.84 * 0.53 / 1000 >= 8.1 && PD * 0.895 * 0.53 / 1000 <= 8.7, 'O2-Makeup 8.1–8.7 t bei 47 %');
assert(2 * 1500 === 3000 && 3 * 1500 === 4500, 'Schild kg/m² Mond');
assert(100 * 125 / 1000 === 12.5, 'Fission 12,5 t');
const wLo = PD * 3.977 * 0.02 / 1000, wHi = PD * 3.977 * 0.065 / 1000;
assert(wLo > 1.4 && wLo < 1.6 && wHi > 4.6 && wHi < 4.8, 'Wasser-Makeup-Band');
const battLo = 35400 / 150, battHi = 35400 / 100; // kWh / Wh/kg → kg
assert(Math.abs(battLo - 236) < 1 && Math.abs(battHi - 354) < 1, 'Mond-Äquator-Batterie 236–354 t');

// --- Monte Carlo ------------------------------------------------------------
const pct = (sorted, q) => {
  const i = q * (sorted.length - 1), lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};
const median = (arr) => { const s = [...arr].sort((a, b) => a - b); return pct(s, 0.5); };

const results = []; // {body,strat,mtbf,leo[],surface[],fleet[],op[]}
for (const body of BODIES) {
  for (const mtbf of SUPPORT) {
    const store = Object.fromEntries(STRATEGIES.map(s => [s, { leo: [], surface: [], fleet: [], op: [] }]));
    const pairDiff = { 'Machine-First<Human-First': 0, 'Hybrid<Human-First': 0, 'Machine-First<Hybrid': 0 };
    for (let r = 0; r < N_MC; r++) {
      const sh = drawShared(body);
      const leoByStrat = {};
      for (const strat of STRATEGIES) {
        const st = drawStrategy(body, strat);
        const c = compute(body, strat, mtbf, sh, st);
        store[strat].leo.push(c.leo_t); store[strat].surface.push(c.surface_t);
        store[strat].fleet.push(c.nFleet); store[strat].op.push(c.operator_h);
        leoByStrat[strat] = c.leo_t;
      }
      if (leoByStrat['Machine-First'] < leoByStrat['Human-First']) pairDiff['Machine-First<Human-First']++;
      if (leoByStrat['Hybrid'] < leoByStrat['Human-First']) pairDiff['Hybrid<Human-First']++;
      if (leoByStrat['Machine-First'] < leoByStrat['Hybrid']) pairDiff['Machine-First<Hybrid']++;
    }
    for (const strat of STRATEGIES) {
      const s = store[strat];
      const leoSorted = [...s.leo].sort((a, b) => a - b);
      const row = {
        koerper: body, strategie: strat, mtbhI_fault_h: mtbf,
        leo_median_t: pct(leoSorted, 0.5), leo_p10_t: pct(leoSorted, 0.1), leo_p90_t: pct(leoSorted, 0.9),
        oberflaeche_median_t: median(s.surface), flotte_roboter_median: median(s.fleet),
        operator_stunden_median: Math.round(median(s.op)),
        _pairShare: { ...pairDiff },
      };
      row.landungen_100t = Math.ceil(row.oberflaeche_median_t / 100);
      row.landungen_15t = Math.ceil(row.oberflaeche_median_t / 15);
      results.push(row);
    }
  }
}

// --- Gleichstand-Auswertung (Median-Schnitt in log-log, stückweise linear) --
function crossover(body, sA, sB) {
  const a = SUPPORT.map(m => results.find(r => r.koerper === body && r.strategie === sA && r.mtbhI_fault_h === m).leo_median_t);
  const b = SUPPORT.map(m => results.find(r => r.koerper === body && r.strategie === sB && r.mtbhI_fault_h === m).leo_median_t);
  const diffs = a.map((v, i) => v - b[i]);
  let cross = null;
  for (let i = 0; i < SUPPORT.length - 1; i++) {
    if (diffs[i] === 0) { cross = SUPPORT[i]; break; }
    if (diffs[i] * diffs[i + 1] < 0) {
      const x0 = Math.log10(SUPPORT[i]), x1 = Math.log10(SUPPORT[i + 1]);
      const frac = Math.abs(diffs[i]) / (Math.abs(diffs[i]) + Math.abs(diffs[i + 1]));
      cross = Math.round(Math.pow(10, x0 + frac * (x1 - x0)) * 10) / 10; break;
    }
  }
  const overlap = SUPPORT.filter(m => {
    const ra = results.find(r => r.koerper === body && r.strategie === sA && r.mtbhI_fault_h === m);
    const rb = results.find(r => r.koerper === body && r.strategie === sB && r.mtbhI_fault_h === m);
    return ra.leo_p90_t >= rb.leo_p10_t && rb.leo_p90_t >= ra.leo_p10_t;
  });
  const at10000 = results.find(r => r.koerper === body && r.strategie === sA && r.mtbhI_fault_h === 10000);
  const bt10000 = results.find(r => r.koerper === body && r.strategie === sB && r.mtbhI_fault_h === 10000);
  const shareKey = `${sA}<${sB}`;
  return {
    paar: `${sA} vs ${sB}`, koerper: body,
    median_schnitt_h: cross,
    delta_pct_bei_10000h: Math.round(((at10000.leo_median_t - bt10000.leo_median_t) / bt10000.leo_median_t) * 1000) / 10,
    median_a_10000h_t: Math.round(at10000.leo_median_t), median_b_10000h_t: Math.round(bt10000.leo_median_t),
    ueberlappungs_stützpunkte_h: overlap,
    anteil_laeufe_a_kleiner_b: Math.round((at10000._pairShare[shareKey] / N_MC) * 1000) / 10,
  };
}
const gleichstand = [];
for (const body of BODIES) {
  gleichstand.push(crossover(body, 'Machine-First', 'Human-First'));
  gleichstand.push(crossover(body, 'Hybrid', 'Human-First'));
  gleichstand.push(crossover(body, 'Machine-First', 'Hybrid'));
}

// --- Deterministische Referenz (Bandmitten) + OAT-Sensitivität -------------
function midShared(body) {
  const V = 310, r = 3.5, A = 2 * V / r + Math.PI * r * r;
  const thick = body === 'Mond' ? 2.5 : 1.85, dens = body === 'Mond' ? 1500 : 1250;
  return {
    food_rate: 2.39, water_closure: 0.9575, o2_rate: 0.8675, o2_recovery: 0.61,
    habitat_vol: V, schild_area_m2: A, schild_t: A * thick * dens / 1000,
    habitat_base_pp: 4400, assembly_hours: 12000, shield_prod: 10, duty: 0.475,
    robot_mass_t: 1.75, spare_per_repair_t: 0.035, wear_frac: 0.0025, cc_frac: 0.10,
    phi: body === 'Mond' ? 13 : (PHI_MARS.S0_min + PHI_MARS.S0_max) / 2,
    mttr_human: Math.sqrt(2 * 16), delay_eff_s: 6,
  };
}
function midStrategy(strat) {
  if (strat === 'Human-First') return { redundancy: 1.0, robot_share: 0.25, ops_h: 4000, mtbhI_build: Math.sqrt(24 * 240), sol_queue_h: 30, crew_wait_h: 96, mttr_peer: Math.sqrt(4 * 24), p_peer: 0.675 };
  if (strat === 'Hybrid') return { redundancy: 1.125, robot_share: 0.65, ops_h: 7000, mtbhI_build: Math.sqrt(48 * 500), sol_queue_h: 30, crew_wait_h: 96, mttr_peer: Math.sqrt(4 * 24), p_peer: 0.675 };
  return { redundancy: 1.20, robot_share: 0.95, ops_h: 10000, mtbhI_build: Math.sqrt(100 * 1000), sol_queue_h: 30, crew_wait_h: 96, mttr_peer: Math.sqrt(4 * 24), p_peer: 0.675 };
}
const reference = {};
for (const body of BODIES) for (const strat of STRATEGIES) {
  const c = compute(body, strat, 1000, midShared(body), midStrategy(strat));
  reference[`${body}|${strat}`] = {
    leo_t: Math.round(c.leo_t * 10) / 10, oberflaeche_t: Math.round(c.surface_t * 10) / 10,
    legs_t: Object.fromEntries(Object.entries(c.legs).map(([k, v]) => [k, Math.round(v * 100) / 100])),
    schild_bewegt_t: Math.round(midShared(body).schild_t), flotte_roboter: c.nFleet,
    operator_stunden: Math.round(c.operator_h),
  };
}
function oatSwing() {
  const tests = [
    { name: 'Φ (Transferfaktor)', sh: (s, v) => s.phi = v, lo: (b) => b === 'Mond' ? 10 : PHI_MARS.S0_min, hi: (b) => b === 'Mond' ? 16 : PHI_MARS.S0_max },
    { name: 'Habitatmasse/Person', sh: (s, v) => s.habitat_base_pp = v, lo: () => 2800, hi: () => 6000 },
    { name: 'O2-Rückgewinnung', sh: (s, v) => s.o2_recovery = v, lo: () => 0.47, hi: () => 0.75 },
    { name: 'Wasser-Closure', sh: (s, v) => s.water_closure = v, lo: () => 0.935, hi: () => 0.98 },
    { name: 'Nahrungsrate', sh: (s, v) => s.food_rate = v, lo: () => 1.83, hi: () => 2.77 },
    { name: 'Schilddicke', sh: null, lo: (b) => b === 'Mond' ? 2 : 1.5, hi: (b) => b === 'Mond' ? 3 : 2.2, schild: true },
    { name: 'Roboter-Einzelmasse', sh: (s, v) => s.robot_mass_t = v, lo: () => 0.5, hi: () => 3.0 },
    { name: 'Montagestunden gesamt', sh: (s, v) => s.assembly_hours = v, lo: () => 6000, hi: () => 18000 },
    { name: 'Spare-Masse/Reparatur', sh: (s, v) => s.spare_per_repair_t = v, lo: () => 0.01, hi: () => 0.06 },
    { name: 'MTTR-Basis (2–16 h, log)', sh: (s, v) => s.mttr_human = v, lo: () => 2, hi: () => 16 },
    { name: 'Common-Cause-Anteil', sh: (s, v) => s.cc_frac = v, lo: () => 0, hi: () => 0.20 },
    { name: 'Betriebs-Roboterhunden', st: (s, v) => s.ops_h = v, lo: null, hi: null }, // strategieabhängig → relativ ±50 %
  ];
  const out = [];
  for (const t of tests) {
    let worst = 0, detail = '';
    for (const body of BODIES) for (const strat of STRATEGIES) {
      const base = midShared(body), bst = midStrategy(strat);
      const mid = compute(body, strat, 1000, structuredClone(base), structuredClone(bst)).leo_t;
      const loSh = structuredClone(base), hiSh = structuredClone(base);
      const loSt = structuredClone(bst), hiSt = structuredClone(bst);
      if (t.schild) {
        const A = base.schild_area_m2, dens = body === 'Mond' ? 1500 : 1250;
        loSh.schild_t = A * t.lo(body) * dens / 1000; hiSh.schild_t = A * t.hi(body) * dens / 1000;
      } else if (t.st) {
        loSt.ops_h = bst.ops_h * 0.5; hiSt.ops_h = bst.ops_h * 1.5;
      } else { t.sh(loSh, t.lo(body)); t.sh(hiSh, t.hi(body)); }
      const lo = compute(body, strat, 1000, loSh, loSt).leo_t;
      const hi = compute(body, strat, 1000, hiSh, hiSt).leo_t;
      const swing = Math.abs(hi - lo) / mid * 100;
      if (swing > worst) { worst = swing; detail = `${body}/${strat} (Basis ${Math.round(mid)} t)`; }
    }
    out.push({ parameter: t.name, swing_prozent: Math.round(worst * 10) / 10, maximum_bei: detail });
  }
  return out.sort((a, b) => b.swing_prozent - a.swing_prozent);
}
const oat = oatSwing();
// OAT auf die Kipppunkt-Differenz Δ = (Machine−Human)/Human (LEO, 1000 h, deterministisch):
// Φ skaliert beide Strategien gleich und verschiebt Δ kaum — die Δ-Treiber sind die gesuchten Hebel.
function oatDelta() {
  const tests = [
    { name: 'Habitat-Redundanz (Machine)', st: (s, v) => s.redundancy = v, lo: () => 1.10, hi: () => 1.30 },
    { name: 'Spare-Masse/Reparatur', sh: (s, v) => s.spare_per_repair_t = v, lo: () => 0.01, hi: () => 0.06 },
    { name: 'Roboter-Einzelmasse', sh: (s, v) => s.robot_mass_t = v, lo: () => 0.5, hi: () => 3.0 },
    { name: 'Montage-Roboteranteil (Machine)', st: (s, v) => s.robot_share = v, lo: () => 0.90, hi: () => 1.0 },
    { name: 'Betriebs-Roboterhunden (Machine)', st: (s, v) => s.ops_h = v, lo: () => 6000, hi: () => 14000 },
    { name: 'Peer-Reparaturdauer', st: (s, v) => s.mttr_peer = v, lo: () => 4, hi: () => 24 },
    { name: 'Peer-Anteil (Machine)', st: (s, v) => s.p_peer = v, lo: () => 0.50, hi: () => 0.85 },
    { name: 'Common-Cause-Anteil', sh: (s, v) => s.cc_frac = v, lo: () => 0, hi: () => 0.20 },
    { name: 'Φ (Transferfaktor)', sh: (s, v) => s.phi = v, lo: (b) => b === 'Mond' ? 10 : PHI_MARS.S0_min, hi: (b) => b === 'Mond' ? 16 : PHI_MARS.S0_max },
  ];
  const out = [];
  for (const t of tests) {
    let worst = 0, detail = '';
    for (const body of BODIES) for (const mtbfRef of [30, 1000]) {
      const delta = (apply) => {
        const shM = midShared(body), stM = midStrategy('Machine-First');
        const shH = midShared(body), stH = midStrategy('Human-First');
        apply(shM, stM, true); apply(shH, stH, false);
        const m = compute(body, 'Machine-First', mtbfRef, shM, stM).leo_t;
        const h = compute(body, 'Human-First', mtbfRef, shH, stH).leo_t;
        return (m - h) / h * 100;
      };
      const dLo = delta((sh, st, isM) => { if (t.sh) t.sh(sh, t.lo(body)); if (t.st && isM) t.st(st, t.lo(body)); });
      const dHi = delta((sh, st, isM) => { if (t.sh) t.sh(sh, t.hi(body)); if (t.st && isM) t.st(st, t.hi(body)); });
      const swing = Math.abs(dHi - dLo);
      if (swing > worst) { worst = swing; detail = `${body} @ ${mtbfRef} h (Δ-Band ${Math.min(dLo, dHi).toFixed(1)} % bis ${Math.max(dLo, dHi).toFixed(1)} %)`; }
    }
    out.push({ parameter: t.name, delta_swing_prozentpunkte: Math.round(worst * 10) / 10, maximum_bei: detail });
  }
  return out.sort((a, b) => b.delta_swing_prozentpunkte - a.delta_swing_prozentpunkte);
}
const oatDeltaRes = oatDelta();

// --- Ausgaben ----------------------------------------------------------------
const header = 'koerper,strategie,mtbhI_fault_h,leo_median_t,leo_p10_t,leo_p90_t,oberflaeche_median_t,flotte_roboter_median,operator_stunden_median,landungen_100t,landungen_15t';
const csvLines = [header];
for (const r of results) {
  csvLines.push([r.koerper, r.strategie, r.mtbhI_fault_h,
    r.leo_median_t.toFixed(1), r.leo_p10_t.toFixed(1), r.leo_p90_t.toFixed(1),
    r.oberflaeche_median_t.toFixed(1), r.flotte_roboter_median, r.operator_stunden_median,
    r.landungen_100t, r.landungen_15t].join(','));
}
fs.writeFileSync(path.join(HERE, 'kipppunkt-ergebnisse.csv'), csvLines.join('\n') + '\n');

const annahmen = {
  meta: {
    script: 'kipppunkt-modell.mjs (Node-stdlib; kein lauffähiges Python auf Erstellungsmaschine verfügbar)',
    seed: SEED, monte_carlo_N_je_zelle: N_MC, stuetzpunkte_mtbhI_fault_h: SUPPORT,
    referenz: 'je Körper: 10 Personen, 5 Jahre (18.250 Personen-Tage), 100 kW, Habitat 250–370 m³',
    percentiles: 'linear interpoliert (Typ 7)',
  },
  gleichungen: [
    'M_LEO = Σ_leg Φ_Körper · M_leg',
    'Nahrung = PD·r_food; Wasser-Makeup = PD·3,977·(1−Closure); O2-Makeup = PD·r_O2·(1−Recovery)',
    'A = MTBHI/(MTBHI+MTTR_eff); A_eff = A·(1−f_CC); Flotte: P(Binom(N,A_eff) ≥ ceil(R)) ≥ 0,90',
    'Reparatur-Spares = (H_Demand/MTBHI_fault)·m_Spare; Schild: A(V)=2V/r+πr², r=3,5 m [ANNAHME]',
  ],
  parameter: [
    { name: 'Nahrungsrate kg/p/d', band: [1.83, 2.77], basis: 2.39, typ: 'BELEGT-Range', quelle: 'BVAD Rev2 / ISS-Ist; Basis 2,39 kg/p/d' },
    { name: 'Netto-Wasser-Intake kg/p/d', band: [3.977, 3.977], typ: 'BELEGT', quelle: 'BVAD Rev2 (3,217 + 0,76); Throughput-Basis des Makeups' },
    { name: 'Wasser-Closure', band: [0.935, 0.98], typ: 'BELEGT/PROXY', quelle: 'Restart-Anker ~93–94 % bis NASA-Demonstration 98 % (2023)' },
    { name: 'O2-Verbrauch kg/p/d', band: [0.84, 0.895], typ: 'BELEGT', quelle: 'BVAD Rev2' },
    { name: 'O2-Rückgewinnung', band: [0.47, 0.75], typ: 'BELEGT-IST bis ZIEL', quelle: 'ISS-Ist 47 % (Sabatier-Decke ~50–54 %) bis Ziel 75 %' },
    { name: 'CO2-Produktion kg/p/d', band: [1.01, 1.085], typ: 'BELEGT (Kontext)', quelle: 'BVAD Rev2; keine eigene Massenleg (in O2/Wasser-Bilanz enthalten)' },
    { name: 'Fission-Masse 100 kW', band: [12.5, 12.5], einheit: 't', typ: 'BELEGT (Konzept)', quelle: 'NASA 2025 Fission Surface Power Konzept, 125 kg/kW inkl. 20 % MGA' },
    { name: 'Habitat-Druckvolumen m³', band: [250, 370], typ: 'BELEGT/PROXY', quelle: 'NASA: 25 m³/Person Konsens bis 37 m³/Person realistisch' },
    { name: 'Habitat-Hardware kg/Person', band: [2800, 6000], typ: 'PROXY (abgeleitet)', quelle: 'DRA5 (16,5–21,5 t/6 Crew) / DSH (4 Crew); Redundanzfaktor je Strategie als ANNAHME-Stufe' },
    { name: 'Schilddicke Mond m', band: [2, 3], typ: 'PROXY', quelle: '2–3 m Regolith bei 1,5 g/cm³ → 3.000–4.500 kg/m²' },
    { name: 'Schilddicke Mars m', band: [1.5, 2.2], typ: 'PROXY/ANNAHME', quelle: 'Atmosphäre 16–22 g/cm² für 50–100 mSv/a; Dichte 1,0–1,5 g/cm³ ANNAHME' },
    { name: 'Zylinderradius Habitat m', band: [3.5, 3.5], typ: 'ANNAHME', quelle: 'Modellgeometrie für A(V)=2V/r+πr²' },
    { name: 'Φ_Mond (LEO/Oberfläche)', band: PHI_MOND_BAND, typ: 'PROXY-Ableitung', quelle: '>10–16 Starts bzw. 1.200–1.600 t Treibstoff in LEO je 100-t-Kampagne (NASA OIG/GAO); Φ=(Starts·100 t)/100 t' },
    { name: 'Φ_Mars S0 (ohne ISRU)', band: [Math.round(PHI_MARS.S0_min * 10) / 10, Math.round(PHI_MARS.S0_max * 10) / 10], typ: 'ANNAHME-Ableitung', quelle: 'Raketengleichung exp(ΣΔv/(Isp·g0))·Strukturfaktor, Isp 330–380 s, Δv-Szenarien (s.u.)' },
    { name: 'Φ_Mars S2 (mit ISRU-Betankung)', band: [Math.round(PHI_MARS.S2_min * 10) / 10, Math.round(PHI_MARS.S2_max * 10) / 10], typ: 'ANNAHME-Ableitung (Sensitivität)', quelle: 'Nur Hinflug-Δv ab LEO; Rückflug-Treibstoff wird am Mars erzeugt' },
    { name: 'Roboter-Einzelmasse t', band: [0.5, 3.0], typ: 'ANNAHME (keine Quelle)', quelle: 'Band großer Bauroboter; als Annahme ausgewiesen' },
    { name: 'Schild-Bewegungsproduktivität t/h', band: [5, 15], typ: 'ANNAHME', quelle: 'Größenordnung Bagger-Proxy (AES-Baggerarbeiten); keine direkte Messquelle im Modell' },
    { name: 'Montage-Stunden gesamt', band: [6000, 18000], typ: 'ANNAHME', quelle: 'Aufgabeninventar Bau/Montage; Roboteranteil je Strategie 0,15–1,0' },
    { name: 'Betriebs-Roboterhunden (5 a)', band: 'Human 2.000–6.000; Hybrid 4.000–10.000; Machine 6.000–14.000', typ: 'ANNAHME', quelle: 'Inspektion/Logistik/Prozessbetreuung' },
    { name: 'MTTR Crew lokal h', band: ['loguniform', 2, 16], typ: 'ANNAHME', quelle: 'Eingriffsdauer bei lokaler Reparatur' },
    { name: 'MTTR Peer-Reparatur h', band: ['loguniform', 4, 24], typ: 'ANNAHME', quelle: 'Roboter repariert Roboter' },
    { name: 'Peer-Anteil Machine', band: [0.5, 0.85], typ: 'ANNAHME', quelle: 'Anteil der Fehler ohne (Erd-/Crew-)Eingriff lösbar' },
    { name: 'MTBHI_Build (Eskalation) h', band: 'Human logU 24–240; Hybrid 48–500; Machine 100–1.000', typ: 'ANNAHME', quelle: 'Intervall bis zur Aufgaben-Eskalation an Operatoren' },
    { name: 'Common-Cause-Fraktion', band: [0, 0.20], typ: 'ANNAHME', quelle: 'Annahmen-Spanne; A_eff = A·(1−f_CC)' },
    { name: 'Delay-Faktor Mond (Erd-Teleop)', band: '1,39 @1,5 s; 1,74 @3 s; Hülle 4–8 s linear modelliert', typ: 'PROXY+ANNAHME-Modell', quelle: 'Seo 2023 (ICRA) / NASA-LTV-Anker; lineare Extrapolation als Modellannahme gelabelt' },
    { name: 'Sol-Queue Mars (Hybrid) h', band: [12, 48], typ: 'ANNAHME', quelle: 'Erd-Planungstakt wirkt auf Kalender-Reparaturdauer, nicht auf Eingriffsstunden' },
    { name: 'Crew-Wartezeit Mars (Machine) h', band: [24, 168], typ: 'ANNAHME', quelle: 'Nicht-peer-lösbare Fehler warten auf Crew-Eingriff aus Kapseln' },
    { name: 'Duty-Zyklus Roboter', band: [0.35, 0.60], typ: 'ANNAHME', quelle: 'Anteil der Kalenderzeit mit Aufgabenbetrieb' },
    { name: 'Spare-Masse je Reparatur t', band: [0.01, 0.06], typ: 'ANNAHME', quelle: 'Verbrauchte Ersatzteile je behobenem Fehler' },
    { name: 'Verschleißrate t/t Schildmasse', band: [0.001, 0.004], typ: 'ANNAHME', quelle: 'Ersatzteile je bewegter Schildtonne' },
    { name: 'Bereitschaftsziel Flotte', band: [0.90, 0.90], typ: 'MODELLFESTLEGUNG', quelle: 'Aufgabenkapazität (≥ ceil(R) Roboter verfügbar) mit 90 % Wahrscheinlichkeit' },
  ],
  phi_mars_herleitung: {
    formel: 'Φ = exp(ΣΔv/(Isp·g0)) · Strukturfaktor',
    Isp_LOX_CH4_s: PHI_MARS.ispBand, delta_v_hinflug_m_s: PHI_MARS.dvOut, delta_v_rueckflug_m_s: PHI_MARS.dvRet,
    strukturfaktor_ANNAHME: PHI_MARS.strukturfaktor,
    S0_ohne_ISRU: [Math.round(PHI_MARS.S0_min * 10) / 10, Math.round(PHI_MARS.S0_max * 10) / 10],
    S2_mit_ISRU: [Math.round(PHI_MARS.S2_min * 10) / 10, Math.round(PHI_MARS.S2_max * 10) / 10],
    hinweis: 'Δv-Bänder sind Szenarien (Aerocapture-Anteile eingerechnet), keine Punktprognose.',
  },
  solar_sensitivitaet_S3: {
    mond_aequator_batterie: { energie_kwh: 35400, bei_100_Wh_kg_t: 354, bei_150_Wh_kg_t: 236, annahme: '100 kW × 354 h Nacht; nur Szenario-Fußnote, nicht Basis' },
    mars_solar_DRA: '>22 t für 25 kW inkl. Staub-Array (Warnanker; NICHT linear auf 100 kW skaliert)' ,
    basis_alle_rechnungen: 'Fission 100 kW = 12,5 t',
  },
  isru_sensitivitaet: {
    S0: 'Kein ISRU — alle Verbrauchsmassen importiert (MC-Basis).',
    S1_O2_demonstrator: { anlagen: 2, masse_je_kg: 565.5, leistung_je_kW: 23.71, quelle: 'DRA5; keine O2-Gutschrift im Modell (keine Produktionsrate vorgegeben)' },
    S2_mars_rueckflug: { LOX_t: 933, CH4_t: 267, wasserfeed_t: 600, anlagenmasse_t: [1.7, 2.2], alternative_compass_t: 16.2, quelle: 'EMC2016 bzw. Compass (16,2 t/300 t); Φ_S2 s.o.' },
    mond_isru: 'Wasser/Treibstoff am Mond nur als Mars-Analogie mit Label — primär nicht belegt.',
    moxie_warnhinweis: 'MOXIE produzierte insgesamt 122 g O2 (Demonstrator) — Reife-Warnung, keine Skalierungsbasis.',
  },
  volumen_ledger: {
    einheit: 'm³, % = Anteil am Gesamt-Funktionsvolumen je Architektur',
    annahme_hinweis: 'Druckvolumen Habitat = Bandmitte 310 m³ (250–370). ECLSS/Logistik-Druckvolumen und offene Prozesshülle sind MODELLANNAHMEN (keine Messwerte, keine Bauplanung).',
    Human: { druckvolumen_habitat_m3: 310, eclss_logistik_druck_m3: 180, offene_prozesshuelle_m3: 60 },
    Hybrid: { druckvolumen_habitat_m3: 310, eclss_logistik_druck_m3: 160, offene_prozesshuelle_m3: 110 },
    Machine: { druckvolumen_habitat_m3: 310, eclss_logistik_druck_m3: 140, offene_prozesshuelle_m3: 180 },
  },
  latenz_ledger: {
    mond: { crew_lokal_s: 0, erd_einweg_s: 1.3, erd_rundreise_licht_s: 2.6, wirksame_huelle_s: [4, 8], seo_faktoren: { '1,5 s': 1.39, '3 s': 1.74 } },
    mars: { distanz_mio_km: [54.6, 400.2], einweg_min: [3, 22.4], rundreise_min: [6, 44.8], betrieb: '~1 Sol operativ (Erd-Planungstakt)', konjunktion: 'Blackout über Wochen (Größenordnung)' },
    hinweis_g3: 'Zonengrenzen in Grafik G3 sind schematisch und ohne erfundene Schwellenwerte.',
  },
  referenzwerte_bandmitte_bei_1000h: reference,
  gleichstand: gleichstand,
  sensitivitaet_OAT_bei_1000h: oat,
  sensitivitaet_kipppunkt_delta_bei_30_und_1000h: oatDeltaRes,
  asserts_bestanden: ['Nahrung 43,6 t @2,39 kg/p/d', 'O2-Makeup 8,1–8,7 t @47 %', 'Schild 3.000–4.500 kg/m² (2–3 m, 1,5 g/cm³)', 'Fission 12,5 t', 'Wasser-Makeup 1,5–4,7 t', 'Mond-Batterie 236–354 t'],
};
fs.writeFileSync(path.join(HERE, 'kipppunkt-annahmen.json'), JSON.stringify(annahmen, null, 2) + '\n');

// --- Konsolen-Zusammenfassung ----------------------------------------------
console.log('Seed', SEED, 'N', N_MC, 'Zeilen', results.length);
for (const r of results) {
  console.log(`${r.koerper.padEnd(5)} ${r.strategie.padEnd(13)} MTBHI=${String(r.mtbhI_fault_h).padStart(5)} LEO med=${Math.round(r.leo_median_t)} p10=${Math.round(r.leo_p10_t)} p90=${Math.round(r.leo_p90_t)} Surf=${Math.round(r.oberflaeche_median_t)}t Flotte=${r.flotte_roboter_median} OpStd=${r.operator_stunden_median}`);
}
for (const g of gleichstand) console.log('GLEICHSTAND', JSON.stringify(g));
console.log('TOP-OAT', JSON.stringify(oat.slice(0, 5)));
console.log('TOP-DELTA-OAT', JSON.stringify(oatDeltaRes.slice(0, 5)));
// Monotonie-Check: Median je Strategie über MTBHI nicht zunehmend (Toleranz 2 %)
for (const body of BODIES) for (const strat of STRATEGIES) {
  const seq = SUPPORT.map(m => results.find(r => r.koerper === body && r.strategie === strat && r.mtbhI_fault_h === m).leo_median_t);
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] > seq[i - 1] * 1.02) console.log(`MONOTONIE-WARNUNG ${body}/${strat} bei ${SUPPORT[i]}h: ${Math.round(seq[i - 1])} -> ${Math.round(seq[i])}`);
  }
}
console.log('CSV+JSON geschrieben.');
