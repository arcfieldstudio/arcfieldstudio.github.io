#!/usr/bin/env node
/**
 * Normalisierungs- & Epoch-AI-Import-Skript für arcfield.studio/benchmark/
 * Zero external dependencies (reines Node.js ESM).
 *
 * Nutzung:
 *   node benchmark/scripts/normalize_benchmarks.mjs --epoch-dir <pfad-zum-entpackten-zip>
 *   node benchmark/scripts/normalize_benchmarks.mjs --epoch-dir <pfad> --sync-horizons
 *   node benchmark/scripts/normalize_benchmarks.mjs --epoch-dir <pfad> --check
 *
 * WICHTIG: Fass niemals benchmark/data/museum.json an (nur lesender Integritäts-Check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCHMARK_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(BENCHMARK_DIR, '..');
const DATA_DIR = path.join(BENCHMARK_DIR, 'data');
const CURATED_PATH = path.join(__dirname, 'curated_overrides.json');
const HORIZONS_STATUS_PATH = path.join(REPO_ROOT, 'journal', 'data', 'benchmark-status.json');

const SNAPSHOT_DATE = '2026-12-16';
const EPOCH_META = {
  name: 'Epoch AI — Capabilities & benchmarking',
  url: 'https://epoch.ai/benchmarks/use-this-data',
  zip_url: 'https://epoch.ai/data/benchmark_data.zip',
  license: 'CC BY 4.0',
  license_url: 'https://creativecommons.org/licenses/by/4.0/',
  accessed: SNAPSHOT_DATE,
  etag: '"db2482ea805e976b2f34edf8232b23b3"',
  sha256: 'B491BE1032A84B6756A6273F0ECEFA9D4A2D7127109F5BBC5DCF6015AA5C86DC',
  attribution_de:
    'Daten (GPQA Diamond, SWE-bench Verified, HLE, MMLU, GSM8K): Epoch AI, „Capabilities & benchmarking“ (2026), https://epoch.ai/benchmarks/use-this-data, abgerufen am 16.12.2026, lizenziert unter CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Redaktionell ausgewählt und normalisiert.',
  attribution_en:
    'Data (GPQA Diamond, SWE-bench Verified, HLE, MMLU, GSM8K): Epoch AI, “Capabilities & benchmarking” (2026), https://epoch.ai/benchmarks/use-this-data, accessed 16 Dec 2026, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Editorially selected and normalized.',
};

// Explizite, geprüfte Zuordnung: kanonische Repo-model_id -> exakte Epoch-Basis-Präfixe
// Niemals verschiedene Release-Checkpoints mischen (z. B. deepseek-v4.1-flash-1017 ≠ 09-09; deepseek-v4-pro-0813 ≠ 04-24)
const EPOCH_MODEL_MAP = {
  'gpt-3-5-turbo': ['gpt-3.5-turbo-1106', 'gpt-3.5-turbo-0613'],
  'gpt-4-0314': ['gpt-4-0314'],
  'claude-3-opus': ['claude-3-opus-20240229'],
  'gpt-4o': ['gpt-4o-2024-05-13'],
  'claude-3-5-sonnet': ['claude-3-5-sonnet-20240620'],
  'llama-3-1-405b': ['Llama-3.1-405B-Instruct'],
  'openai-o1': ['o1-2024-12-17'],
  'qwen-2-5-72b': ['Qwen2.5-72B'],
  'deepseek-v3': ['DeepSeek-V3'],
  'deepseek-r1': ['DeepSeek-R1'],
  'claude-3-7-sonnet': ['claude-3-7-sonnet-20250219'],
  'gemini-2-5-pro': ['gemini-2.5-pro-exp-03-25', 'gemini-2.5-pro'],
  'openai-o3': ['o3-2025-04-16'],
  'gpt-5': ['gpt-5-2025-08-07'],
  'claude-opus-4-6': ['claude-opus-4-6'],
  'gemini-3-1-pro': ['gemini-3.1-pro-preview'],
  'gpt-5-4': ['gpt-5.4-2026-03-05'],
  'deepseek-v4-1-flash': ['deepseek-v4.1-flash-1017'],
  'claude-opus-5-5': ['claude-opus-5-5'],
  'gemini-4-carbon': ['gemini-4-carbon'],
  'claude-fable-5-2': ['claude-fable-5-2'],
  'gpt-6-2-astra': ['gpt-6.2-astra'],
  'glm-5-3': ['glm-5.3'],
  'glm-5-3-flash': ['glm-5.3-flash'],
  'deepseek-v4-pro': ['deepseek-v4-pro-0813'],
  'grok-4-7': ['grok-4.7'],
  'gpt-6-luna': ['gpt-6-luna'],
  'kimi-k3-1-pro': ['kimi-k3.1-pro-together', 'kimi-k3.1-pro'],
  'claude-haiku-5-5': ['claude-haiku-5-5'],
  'mistral-large-4': ['mistral-large-4-0'],
  'qwen4-max': ['qwen4-max'],
  'gpt-6-2-sol': ['gpt-6.2-sol'],
  'gemini-4-neon': ['gemini-4-neon'],
  'tencent-hy4': ['hy4-fp8-modal'],
  'glm-5-4': ['glm-5.4'],
  'qwen4-35b-a3b': ['Qwen4-35B-A3B'],
  'muse-ember-1-1-free': ['muse-ember-1.1'],
  'gpt-6-3-astra': ['gpt-6.3-astra'],
};

const VALID_SOURCE_TYPES = new Set(['epoch', 'independent', 'vendor', 'archbench']);
const THINKING_ORDER = ['none', 'minimal', 'low', 'medium', '16k', '32k', '64k', 'high', 'xhigh', 'max', 'persistent_24h', null];
const VALID_THINKING = new Set(THINKING_ORDER);
const EFFORT_SUFFIX_RE = /_(none|minimal|low|medium|high|xhigh|max|unknown|\d+[kK])$/;

const EPOCH_BENCH_SPECS = [
  { bid: 'gpqa_diamond', file: 'gpqa_diamond.csv', scoreCol: 'mean_score', seCol: 'stderr', kind: 'internal' },
  { bid: 'swe_bench_verified', file: 'swe_bench_verified.csv', scoreCol: 'mean_score', seCol: 'stderr', kind: 'internal' },
  { bid: 'hle', file: 'hle_external.csv', scoreCol: 'Accuracy', seCol: 'Accuracy Standard Error', kind: 'external_independent' },
  { bid: 'mmlu', file: 'mmlu_external.csv', scoreCol: 'EM', seCol: null, kind: 'external_mixed' },
  { bid: 'gsm8k', file: 'gsm8k_external.csv', scoreCol: 'EM', seCol: null, kind: 'external_mixed' },
];

function parseArgs(argv) {
  const args = { epochDir: null, syncHorizons: false, check: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--epoch-dir' && argv[i + 1]) args.epochDir = argv[++i];
    else if (argv[i] === '--sync-horizons') args.syncHorizons = true;
    else if (argv[i] === '--check') args.check = true;
  }
  return args;
}

function parseCsv(filePath) {
  const txt = fs.readFileSync(filePath, 'utf8');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (inQuotes) {
      if (c === '"' && txt[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some(x => x.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    if (row.some(x => x.trim() !== '')) rows.push(row);
  }
  const header = rows[0].map(h => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map(r => Object.fromEntries(header.map((h, idx) => [h, r[idx] ?? ''])));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function classifyExternalMixed(srcStr) {
  if (/Stanford|HELM|CRFM|Epoch|Artificial Analysis|Leaderboard/i.test(srcStr || '')) {
    return 'independent';
  }
  return 'vendor';
}

function run() {
  const args = parseArgs(process.argv);
  if (!args.epochDir) {
    console.error('Fehler: --epoch-dir <pfad-zum-entpackten-epoch-zip> erforderlich.');
    process.exit(1);
  }
  const epochDir = path.resolve(args.epochDir);
  const curated = JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8'));

  // 1. Epoch model_metadata laden (für exakte Release-Daten & Display-Namen)
  const metaRows = parseCsv(path.join(epochDir, 'model_metadata.csv'));
  const metaByMv = new Map();
  const dateByBase = new Map();
  for (const r of metaRows) {
    if (!r.model_version) continue;
    metaByMv.set(r.model_version, r);
    const m = r.model_version.match(EFFORT_SUFFIX_RE);
    const base = m ? r.model_version.slice(0, -m[0].length) : r.model_version;
    if (r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !dateByBase.has(base)) {
      dateByBase.set(base, r.date);
    }
  }

  // 2. Modelle normalisieren (exakte Epoch-Daten ersetzen -15 Monats-Platzhalter)
  const models = curated.models.map(m => {
    const bases = EPOCH_MODEL_MAP[m.id] || [];
    let releaseDate = m.release_date;
    const isPlaceholderMidMonth = /^2026-(08|09|10|11|12)-15$/.test(m.release_date);
    if (isPlaceholderMidMonth) {
      for (const b of bases) {
        const epochDate = dateByBase.get(b);
        if (epochDate) {
          releaseDate = epochDate;
          break;
        }
      }
    }
    return {
      ...m,
      release_date: releaseDate,
    };
  });

  models.sort((a, b) => a.release_date.localeCompare(b.release_date) || a.id.localeCompare(b.id));
  const modelById = new Map(models.map(m => [m.id, m]));
  const aliasToId = new Map();
  for (const m of models) {
    aliasToId.set(m.id, m.id);
    for (const alias of m.aliases || []) aliasToId.set(alias, m.id);
  }

  // 3. Benchmarks normalisieren
  const benchmarks = curated.benchmarks.map(b => ({ ...b }));
  const benchById = new Map(benchmarks.map(b => [b.id, b]));

  // 4. Epoch-Scores extrahieren
  const baseToModel = new Map();
  for (const [mid, bases] of Object.entries(EPOCH_MODEL_MAP)) {
    if (!modelById.has(mid)) throw new Error(`EPOCH_MODEL_MAP verweist auf unbekanntes Modell: ${mid}`);
    bases.forEach((b, priority) => baseToModel.set(b, { mid, priority }));
  }

  function parseVersion(mv, rowName = '') {
    const m = mv.match(EFFORT_SUFFIX_RE);
    const base = m ? mv.slice(0, -m[0].length) : mv;
    const rawSuffix = m ? m[1].toLowerCase() : null;
    const meta = metaByMv.get(mv);
    const disp = `${meta?.display_name || ''} ${rowName || ''}`;
    let thinking_level = null;
    if (rawSuffix && rawSuffix !== 'unknown') {
      thinking_level = rawSuffix;
    } else if (/\(no thinking\)|\(non-thinking\)/i.test(disp)) {
      thinking_level = 'none';
    }
    if (!VALID_THINKING.has(thinking_level)) {
      thinking_level = null;
    }
    return { base, thinking_level };
  }

  const epochScores = [];
  const epochCoveredPairs = new Set(); // model_id::benchmark_id

  for (const spec of EPOCH_BENCH_SPECS) {
    const rows = parseCsv(path.join(epochDir, spec.file));
    const best = new Map(); // key = model_id::thinking_level::benchmark_id

    for (const r of rows) {
      const mv = (r['Model version'] || '').trim();
      if (!mv) continue;
      const { base, thinking_level } = parseVersion(mv, r['Name'] || '');
      const hit = baseToModel.get(base);
      if (!hit) continue;
      // Epoch maps the MMLU Base row to the same key as the original chat release.
      if (mv === 'DeepSeek-V3' && /\bBase\b/i.test(r.Name || '')) continue;

      const rawVal = parseFloat(r[spec.scoreCol]);
      if (!Number.isFinite(rawVal)) continue;
      // Epoch stores scores in [0, 1]
      const score = round1(rawVal <= 1.0001 ? rawVal * 100 : rawVal);
      const rawSe = spec.seCol ? parseFloat(r[spec.seCol]) : NaN;
      const stderr = Number.isFinite(rawSe) ? round1(rawSe <= 1.0001 ? rawSe * 100 : rawSe) : null;

      let sourceType;
      let sourceLabel;
      const origSource = (r['Source'] || '').trim();
      if (spec.kind === 'internal') {
        sourceType = 'epoch';
        sourceLabel = `Epoch AI (${spec.file}, CC BY 4.0)`;
      } else if (spec.kind === 'external_independent') {
        sourceType = 'independent';
        sourceLabel = origSource
          ? `${origSource} via Epoch AI (${spec.file}, CC BY 4.0)`
          : `CAIS / Scale HLE via Epoch AI (${spec.file}, CC BY 4.0)`;
      } else {
        sourceType = classifyExternalMixed(origSource);
        sourceLabel = origSource
          ? `${origSource} via Epoch AI (${spec.file}, CC BY 4.0)`
          : `Epoch AI External Hub (${spec.file}, CC BY 4.0)`;
      }

      const key = `${hit.mid}::${thinking_level ?? 'null'}::${spec.bid}`;
      const started = r['Started at'] || '';
      const preferIndependent = sourceType === 'independent' ? 0 : 1;
      const candidate = {
        model_id: hit.mid,
        thinking_level,
        benchmark_id: spec.bid,
        score,
        cost_per_1m: modelById.get(hit.mid).cost_per_1m ?? null,
        cost_per_task: null,
        release_date: modelById.get(hit.mid).release_date,
        source_type: sourceType,
        source: sourceLabel,
        stderr,
        epoch_model_version: mv,
        _priority: hit.priority,
        _prefIndep: preferIndependent,
        _started: started,
      };

      const prev = best.get(key);
      const isBetter =
        !prev ||
        candidate._priority < prev._priority ||
        (candidate._priority === prev._priority && candidate._prefIndep < prev._prefIndep) ||
        (candidate._priority === prev._priority && candidate._prefIndep === prev._prefIndep && candidate._started > prev._started);

      if (isBetter) best.set(key, candidate);
    }

    // Redundante null-Zeile entfernen, wenn dieselbe (model_id, benchmark_id) bereits mit identischem Score + expliziter Stufe vorliegt
    const list = [...best.values()];
    for (const c of list) {
      if (c.thinking_level === null) {
        const dup = list.some(
          o => o.model_id === c.model_id && o.benchmark_id === c.benchmark_id && o.thinking_level !== null && Math.abs(o.score - c.score) < 0.05
        );
        if (dup) continue;
      }
      const { _priority, _prefIndep, _started, ...clean } = c;
      epochScores.push(clean);
      epochCoveredPairs.add(`${clean.model_id}::${clean.benchmark_id}`);
    }
  }

  // 5. Kuratierte Scores einmischen (ohne Duplikate zu Epoch-gedeckten Paaren)
  const mergedScores = [...epochScores];
  const seenKeys = new Set(epochScores.map(s => `${s.model_id}::${s.thinking_level ?? 'null'}::${s.benchmark_id}`));

  for (const cs of curated.curated_scores) {
    const model = modelById.get(cs.model_id);
    if (!model) throw new Error(`Kuratierter Score verweist auf unbekanntes Modell: ${cs.model_id}`);
    const pairKey = `${cs.model_id}::${cs.benchmark_id}`;
    // Wenn Epoch AI bereits Messungen für (model_id, benchmark_id) liefert und der kuratierte Eintrag keine eigene Denkstufe hat,
    // ersetzt Epoch AI den nicht-aufgelösten Legacy-Eintrag.
    if (epochCoveredPairs.has(pairKey) && cs.thinking_level === null) {
      continue;
    }
    const fullKey = `${cs.model_id}::${cs.thinking_level ?? 'null'}::${cs.benchmark_id}`;
    if (seenKeys.has(fullKey)) continue;
    seenKeys.add(fullKey);
    mergedScores.push({
      model_id: cs.model_id,
      thinking_level: cs.thinking_level ?? null,
      benchmark_id: cs.benchmark_id,
      score: cs.score,
      cost_per_1m: model.cost_per_1m ?? null,
      cost_per_task: cs.cost_per_task ?? null,
      release_date: model.release_date,
      source_type: cs.source_type,
      source: cs.source,
      stderr: null,
      epoch_model_version: null,
    });
  }

  // Deterministisch sortieren
  const tlIdx = tl => {
    const i = THINKING_ORDER.indexOf(tl);
    return i === -1 ? 999 : i;
  };
  mergedScores.sort(
    (a, b) =>
      a.benchmark_id.localeCompare(b.benchmark_id) ||
      a.release_date.localeCompare(b.release_date) ||
      a.model_id.localeCompare(b.model_id) ||
      tlIdx(a.thinking_level) - tlIdx(b.thinking_level)
  );

  // 6. Harte Validierungs-Assertions
  const errors = [];
  const checkKeys = new Set();
  for (const m of models) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) errors.push(`Ungültiges release_date bei Modell ${m.id}: ${m.release_date}`);
    if (m.release_date > SNAPSHOT_DATE) errors.push(`Cutoff-Verletzung bei Modell ${m.id}: ${m.release_date} > ${SNAPSHOT_DATE}`);
  }
  for (const s of mergedScores) {
    if (!modelById.has(s.model_id)) errors.push(`Orphan model_id: ${s.model_id}`);
    if (!benchById.has(s.benchmark_id)) errors.push(`Orphan benchmark_id: ${s.benchmark_id}`);
    if (!VALID_SOURCE_TYPES.has(s.source_type)) errors.push(`Ungültiger source_type: ${s.source_type}`);
    if (!VALID_THINKING.has(s.thinking_level)) errors.push(`Ungültiges thinking_level: ${s.thinking_level}`);
    if (!s.source || !s.source.trim()) errors.push(`Fehlende source bei ${s.model_id}/${s.benchmark_id}`);
    if (s.release_date > SNAPSHOT_DATE) errors.push(`Cutoff-Verletzung bei Score ${s.model_id}/${s.benchmark_id}`);
    if (s.release_date !== modelById.get(s.model_id).release_date) errors.push(`release_date-Drift bei ${s.model_id}/${s.benchmark_id}`);
    const k = `${s.model_id}::${s.thinking_level ?? 'null'}::${s.benchmark_id}`;
    if (checkKeys.has(k)) errors.push(`Doppelter Messschlüssel: ${k}`);
    checkKeys.add(k);
  }

  // Read-only Integritäts-Check gegen museum.json (Datei wird NIEMALS geschrieben!)
  const museumPath = path.join(DATA_DIR, 'museum.json');
  if (fs.existsSync(museumPath)) {
    const museum = JSON.parse(fs.readFileSync(museumPath, 'utf8'));
    for (const task of museum) {
      for (const entry of task.entries || []) {
        if (entry.model_id === 'codex-session') continue;
        if (!aliasToId.has(entry.model_id)) {
          errors.push(`museum.json Referenz unauflösbar: ${entry.model_id}`);
        }
      }
    }
  }

  if (errors.length) {
    console.error('VALIDIERUNG FEHLGESCHLAGEN:\n' + errors.map(e => '  - ' + e).join('\n'));
    process.exit(1);
  }

  // 7. Exakte Zähler berechnen
  const variantSet = new Set(mergedScores.map(s => `${s.model_id}::${s.thinking_level ?? 'null'}`));
  const multiLevelPairs = new Map();
  for (const s of mergedScores) {
    const k = `${s.model_id}::${s.benchmark_id}`;
    if (!multiLevelPairs.has(k)) multiLevelPairs.set(k, new Set());
    multiLevelPairs.get(k).add(s.thinking_level ?? 'null');
  }
  const multiLevelModels = new Set();
  let multiLevelBenchmarkTrajectories = 0;
  for (const [k, set] of multiLevelPairs) {
    if (set.size >= 2) {
      multiLevelBenchmarkTrajectories++;
      multiLevelModels.add(k.split('::')[0]);
    }
  }

  const bySourceType = { epoch: 0, independent: 0, vendor: 0, archbench: 0 };
  const byThinkingLevel = {};
  for (const s of mergedScores) {
    bySourceType[s.source_type]++;
    const tlKey = s.thinking_level ?? 'unspecified';
    byThinkingLevel[tlKey] = (byThinkingLevel[tlKey] || 0) + 1;
  }

  const meta = {
    schema_version: '2.0',
    snapshot_date: SNAPSHOT_DATE,
    counts: {
      models: models.length,
      thinking_variants: variantSet.size,
      multi_level_models: multiLevelModels.size,
      multi_level_trajectories: multiLevelBenchmarkTrajectories,
      benchmarks: benchmarks.length,
      scores: mergedScores.length,
      excluded_after_cutoff: 0,
      by_source_type: bySourceType,
      by_thinking_level: byThinkingLevel,
    },
    sources: {
      epoch: EPOCH_META,
      other: [
        { name: 'Artificial Analysis', note: 'AA Intelligence Index v5.0.2 & Einzelmessungen (12/2026), source_type: independent' },
        { name: 'Vendor Model Cards & Changelogs', note: 'Herstellerangaben (OpenAI, DeepSeek, Anthropic, Xiaomi u. a.), source_type: vendor' },
        { name: 'ArchBench Core v1', note: 'Eigener deterministischer Architektur-/3D-Benchmark, source_type: archbench' },
      ],
    },
  };

  if (!args.check) {
    fs.writeFileSync(path.join(DATA_DIR, 'models.json'), JSON.stringify(models, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(DATA_DIR, 'benchmarks.json'), JSON.stringify(benchmarks, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(DATA_DIR, 'scores.json'), JSON.stringify(mergedScores, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(DATA_DIR, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

    if (args.syncHorizons) {
      const horizonsStatus = {
        stand: SNAPSHOT_DATE,
        atlas: {
          url: 'https://arcfield.studio/benchmark/',
          modelle: meta.counts.models,
          thinking_variants: meta.counts.thinking_variants,
          benchmarks: meta.counts.benchmarks,
          scores: meta.counts.scores,
        },
        quellen: {
          epoch: bySourceType.epoch,
          independent: bySourceType.independent,
          vendor: bySourceType.vendor,
          archbench: bySourceType.archbench,
        },
      };
      for (const page of ['index.html','index-en.html','frontier-ai/index.html','articles/benchmarks-ki-lesen.html','articles/wenn-benchmarks-verfallen.html']) {
        const file = path.join(REPO_ROOT, 'journal', page);
        const { models, benchmarks, scores } = meta.counts;
        const stats = page === 'index-en.html'
          ? `${models} models · ${benchmarks} benchmarks · ${scores} scores`
          : `${models} Modelle · ${benchmarks} Benchmarks · ${scores} Messwerte`;
        const html = fs.readFileSync(file, 'utf8');
        fs.writeFileSync(file, html.replace(/<span data-stats>[^<]*<\/span>/g, `<span data-stats>${stats}</span>`));
      }
      fs.writeFileSync(HORIZONS_STATUS_PATH, JSON.stringify(horizonsStatus, null, 2) + '\n', 'utf8');
    }
  }

  console.log(args.check ? 'CHECK OK (dry-run)' : 'NORMALISIERUNG OK');
  console.log(JSON.stringify(meta.counts, null, 2));
}

run();
