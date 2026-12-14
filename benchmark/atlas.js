const root = document.querySelector('#atlas');
const params = new URLSearchParams(location.search);
const en = document.documentElement.lang === 'en';
const t = (de, english) => en ? english : de;
const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = value => value == null ? '–' : value.toLocaleString(en ? 'en-US' : 'de-DE', {maximumFractionDigits:4});
const year = m => Number(m.release_date.slice(0,4));
const years = Array.from({length:7}, (_,i) => 2020+i);
const missing = t('Keine Werte für diese Auswahl.', 'No values for this selection.');
const noSource = t('Einzelquelle fehlt', 'No individual source');
const aa = 'aa_intelligence_index';
const selected = (list,key,fallback) => list.includes(params.get(key)) ? params.get(key) : fallback;
const releaseModelIds = ['gpt-6-3-astra','deepseek-v4-1-flash-1214'];
let highlightedModel = releaseModelIds.includes(params.get('model')) ? params.get('model') : null;
const vendorFields = ['source_type','source_kind','provenance','status','origin','reported_by'];
function isVendorReported(entry, model) {
  const values = [...vendorFields.flatMap(key => [entry?.[key], model?.[key]]),
    entry?.source, model?.source,
    entry?.vendor_reported, entry?.is_vendor_reported, model?.vendor_reported, model?.is_vendor_reported];
  return values.some(value => value === true || (typeof value === 'string' && /(vendor|hersteller|manufacturer)/i.test(value)));
}
const vendorBadge = () => ` <span class="vendor-badge" title="${esc(t('Herstellerangabe, unabhängige Prüfung ausstehend','Vendor-reported, independent verification pending'))}" aria-label="${esc(t('Herstellerangabe, unabhängige Prüfung ausstehend','Vendor-reported, independent verification pending'))}">Vendor</span>`;
const tip = document.createElement('div');
tip.id = 'atlas-tip';
tip.hidden = true;
document.body.append(tip);

function showTip(point) {
  tip.textContent = point.dataset.tip;
  tip.hidden = false;
  const r = point.getBoundingClientRect();
  tip.style.left = Math.max(6, Math.min(innerWidth-tip.offsetWidth-6, r.left+14))+'px';
  tip.style.top = Math.max(6, r.bottom+tip.offsetHeight+12 < innerHeight ? r.bottom+8 : r.top-tip.offsetHeight-8)+'px';
}
for (const type of ['pointerover','focusin','click']) {
  root.addEventListener(type, event => {
    const point = event.target.closest('[data-tip]');
    if (point) showTip(point);
    else tip.hidden = true;
  });
}
for (const type of ['scroll','resize','focusout']) addEventListener(type, () => {tip.hidden=true}, true);
root.addEventListener('pointerout', e => {
  if (e.pointerType === 'mouse' && e.target.matches('[data-tip]')) tip.hidden=true;
});
document.addEventListener('keydown', e => { if(e.key==='Escape') tip.hidden=true; });

function group(key, choices, current, label) {
  return `<div class="choices" role="group" aria-label="${label}">${choices.map(([value,name]) =>
    `<button type="button" data-key="${key}" data-value="${esc(value)}" aria-pressed="${current===value}">${esc(name)}</button>`).join('')}</div>`;
}
function plot(points, label, {main=false, log=false, ticks=[0,50,100], median=false, threshold=null, wide=false}={}) {
  if (!points.length) return `<p>${missing}</p>`;
  const narrow = innerWidth < 600;
  const width = main || wide ? (narrow ? 330 : 620) : 310;
  const height = main ? (narrow ? 254 : 336) : wide ? 250 : 157;
  const left = 32, bottom = height-22;
  const x = date => left+(Date.parse(date)-Date.UTC(2020,0,1))/(Date.UTC(2027,0,1)-Date.UTC(2020,0,1))*(width-left-10);
  const scale = v => log ? Math.log10(v) : v;
  const y = v => bottom-(scale(v)-scale(ticks[0]))/(scale(ticks.at(-1))-scale(ticks[0]))*(bottom-16);
  let body = years.map(yr => {
    const px=x(yr+'-01-01');
    return `<path class="grid-line" d="M${px} 14V${bottom}"/><text x="${px}" y="${height-4}" text-anchor="middle">${yr}</text>`;
  }).join('');
  for (const tick of ticks) {
    body+=`<path class="grid-line" d="M${left} ${y(tick)}H${width-5}"/><text text-anchor="end" x="${left-5}" y="${y(tick)+4}">${fmt(tick)}</text>`;
  }
  if (threshold!=null) body+=`<path stroke="var(--sub)" stroke-dasharray="3 4" d="M${left} ${y(threshold)}H${width-5}"/>`;
  const dot = (px,py,r,color,description,modelId='') => `<circle class="pt${modelId && modelId===highlightedModel ? ' is-highlighted' : ''}"${modelId ? ` data-model-id="${esc(modelId)}"` : ''} tabindex="0" role="img" aria-label="${esc(description)}" data-tip="${esc(description)}" cx="${px}" cy="${py}" r="${r}" fill="${color}"/>`;
  if (main) {
    let high=-Infinity;
    const records=points.filter(p => {
      if(p.value<=high) return false;
      high=p.value;
      return true;
    });
    const path=records.map(({m,value},i)=> i ? `H${x(m.release_date)}V${y(value)}` : `M${x(m.release_date)} ${y(value)}`).join('');
    body+=`<path d="${path}" stroke="var(--signal)" stroke-width="2.4" fill="none"/>`;
    const labels = records.length > 1 ? [records[0], records.at(-1)] : records;
    if (!narrow && records.length>6) {
      const middle=records.find(p=>year(p.m)===2023);
      if(middle && middle!==records.at(-1) && middle!==records[0]) labels.push(middle);
    }
    const placed=[];
    for(const {m,value} of labels) {
      const px=x(m.release_date), py=y(value)-13;
      if(py<11 || points.some(p=>Math.abs(y(p.value)-py+4)<11 && (x(p.m.release_date)-px)*(px>width/2?-1:1)>-6 && (x(p.m.release_date)-px)*(px>width/2?-1:1)<m.name.length*7+6)) continue;
      if(placed.some(([a,b])=>Math.abs(a-px)<160 && Math.abs(b-py)<27)) continue;
      placed.push([px,py]);
      body+=`<text class="model-name${m.id===highlightedModel ? ' is-highlighted' : ''}"${m.id ? ` data-model-id="${esc(m.id)}"` : ''} x="${px}" y="${py}" text-anchor="${px>width/2?'end':'start'}">${esc(m.name)}</text>`;
    }
  }
  for(const p of points) {
    const description=`${p.m.name} · ${p.m.org}\n${p.m.release_date.slice(0,7)} · ${p.label || label} · ${fmt(p.value)}${p.unit||''}${p.source ? '\n'+p.source : ''}${p.vendor ? '\nVendor · '+t('Herstellerangabe, unabhängige Prüfung ausstehend','Vendor-reported, independent verification pending') : ''}`;
    body+=dot(x(p.m.release_date),y(p.value),main?4.8:median?2.8:4,p.m.open_weights?'var(--orange)':'var(--signal)',description,p.m.id);
  }
  if(median) for(const yr of years) {
    const values=points.filter(p=>year(p.m)===yr).map(p=>p.value).sort((a,b)=>a-b);
    if(!values.length) continue;
    const mid=(values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
    body+=dot(x(yr+'-07-01'),y(mid),5.5,'var(--af-ink)',`${yr} · Median ${fmt(mid)} % · n = ${values.length}`);
  }
  return `<svg class="chart" role="group" aria-label="${esc(label)}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

function table(head, rows, label) {
  return `<div class="scroll" tabindex="0" role="region" aria-label="${label}"><table><thead><tr>${head.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

async function start() {
  const [rawModels,benchmarks,rawScores,museum] = await Promise.all(['models','benchmarks','scores','museum'].map(async name=>{
    const response=await fetch('data/'+name+'.json');
    if(!response.ok) throw new Error(name);
    return response.json();
  }));
  const models=rawModels.filter(m=>m.release_date<='2026-12-15');
  models.sort((a,b)=>a.release_date.localeCompare(b.release_date));
  const byModel=new Map(models.map(m=>[m.id,m]));
  const scores=rawScores.filter(s=>byModel.has(s.model_id));
  const isCodex=e=>e.model_id==='codex-session';
  const caption=e=>isCodex(e)?'Codex':String(e.year);
  const byBenchmark=new Map(benchmarks.map(b=>[b.id,b]));
  const providers=[...new Set(models.map(m=>m.org))].sort();
  const best=new Map();
  for(const m of models) {
    if(Number.isFinite(m.unified_index) && m.unified_index>(best.get(m.org)?.unified_index??-Infinity)) best.set(m.org,m);
  }
  const filters=[['all',t('Alle','All')],['open','Open weights'],['frontier',t('Beste je Anbieter','Best per provider')]];
  const modes=[['bench','Benchmarks'],['unified','Unified Index'],['metr','METR']];
  const state={
    filter:selected(filters.map(c=>c[0]),'filter','all'),
    provider:selected(providers,'provider','all'),
    metric:selected(modes.map(c=>c[0]),'metric','bench'),
    benchmark:selected([...byBenchmark.keys()],'benchmark','all'),
    prompt:selected(museum.map(p=>p.prompt_id),'prompt',museum[0].prompt_id),
  };
  const taskEntries=()=>museum.find(p=>p.prompt_id===state.prompt).entries;
  const initialPosition=taskEntries().findIndex(e=>e.model_id===params.get('example'));
  let position=initialPosition<0?null:initialPosition;
  function syncSelection(anchor) {
    const url=new URL(location.href);
    for (const [key,v] of Object.entries(state)) {
      if(v==='all'||(key==='metric'&&v==='bench')) url.searchParams.delete(key);
      else url.searchParams.set(key,v);
    }
    if(position===null) url.searchParams.delete('example');
    else url.searchParams.set('example',taskEntries()[position].model_id);
    if(highlightedModel) url.searchParams.set('model',highlightedModel);
    else url.searchParams.delete('model');
    if(anchor) url.hash=anchor;
    history.replaceState(null,'',url);
    return url.href;
  }
  const promptNames=[t('Fahrrad','Bicycle'),t('Zugfahrt','Train journey'),'Python',t('Grundriss','Floor plan')];
  const options=(pairs,current)=>pairs.map(([value,name])=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(name)}</option>`).join('');
  const sources=t('Quellen & Methode','Sources & method');
  const matrix=t('Sättigung','Saturation');
  const price=t('Preis pro Million Tokens','Price per million tokens');
  const noArch=t('36 Architekturaufgaben in vier Kategorien. Noch keine vollständigen Bewertungen.','36 architecture tasks across four categories. No completed evaluations yet.');
  function renderMuseum(slider = null) {
    const task=museum.find(p=>p.prompt_id===state.prompt);
    const entries=task.entries;
    position ??= entries.length-1;
    const current=entries[position];
    const card=e=>`<figure class="panel"><h3>${e.year} · ${isCodex(e)?'Codex (GPT-6)':esc(rawModels.find(m=>m.id===e.model_id)?.name)}</h3>
      <div class="${task===museum[0]?'bicycle':'plan'}" lang="de">${e.type==='svg'?e.content:`<pre>${esc(e.content)}</pre>`}</div>
      <figcaption lang="${isCodex(e)&&en?'en':'de'}">${isCodex(e)&&en?'11 Dec 2026 · Created in this session, unscored.':esc(e.note)}</figcaption></figure>`;
    const gallery=(position ? card(entries[0]):'')+card(current);
    if(slider) {
      slider.setAttribute('aria-valuetext',caption(current));
      root.querySelector('.gallery').innerHTML=gallery;
      root.querySelectorAll('[data-key="position"]').forEach(button=>button.setAttribute('aria-pressed', Number(button.dataset.value)===position));
      return;
    }
    document.querySelector('#museum-viewer').innerHTML=`${group('prompt',museum.map((p,i)=>[p.prompt_id,promptNames[i]]),state.prompt,'Prompt')}
      <p lang="de" style="margin:14px 0">${esc(task.prompt)}</p>
      <div class="row"><input class="range" aria-label="${t('Beispiel','Example')}" type="range" min="0" max="${entries.length-1}" value="${position}" aria-valuetext="${caption(current)}">
      ${group('position',entries.map((e,i)=>[String(i),caption(e)]),String(position),t('Ausgabe','Output'))}</div>
      <div class="gallery">${gallery}</div>`;
  }
  function releasePanel() {
    const vendorHint=t('Herstellerangabe, unabhängige Prüfung ausstehend.','Vendor-reported, independent verification pending.');
    const entries=[
      {id:'gpt-6-3-astra', name:'GPT-6.3 Astra',
       meta:t('OpenAI · 11.12.2026 · proprietär · 1,05M Kontext · $8/$40 je 1M (Long-Context >272K $16/$60)','OpenAI · 11 Dec 2026 · proprietary · 1.05M context · $8/$40 per 1M (long context >272K $16/$60)'),
       scores:t('Terminal-Bench 4.1 67,3 % · Terminal-Bench-Science 78,9 % · FrontierCode-AA 48,4 % · AA-Index 64,0','Terminal-Bench 4.1 67.3% · Terminal-Bench-Science 78.9% · FrontierCode-AA 48.4% · AA-Index 64.0'),
       note:t('Neuer Frontier-Maßstab bei agentischem Coding; unabhängige Nachprüfung ausstehend.','New frontier benchmark for agentic coding; independent verification pending.')},
      {id:'deepseek-v4-1-flash-1214', name:'DeepSeek-V4.1-Flash-1214',
       meta:t('DeepSeek · 14.12.2026 · Open Weights (MIT) · 1M Kontext · $0,30/$1,20 Peak','DeepSeek · 14 Dec 2026 · Open Weights (MIT) · 1M context · $0.30/$1.20 peak'),
       scores:t('Terminal-Bench 4.1 61,1 % (Claude-Code-Harness) · Terminal-Bench-Science 46,5 % · OSWorld 83,3 % (Offline-Subset)','Terminal-Bench 4.1 61.1% (Claude Code harness) · Terminal-Bench-Science 46.5% · OSWorld 83.3% (offline subset)'),
       note:t('Starker Open-Weight-Sprung zum Flash-Preis; unabhängige Einordnung ausstehend.','Strong open-weights jump at flash pricing; independent assessment pending.')},
    ];
    return `<section class="release-panel" id="releases" aria-labelledby="releases-title"><div class="row release-head"><h2 id="releases-title">${t('Aktuelle Releases (Dezember 2026)','Latest releases (December 2026)')}</h2><small>${t('Klick hebt das Modell in Diagrammen und Tabelle hervor.','Click highlights the model in the charts and table.')}</small></div><div class="release-grid">${entries.map(e=>`<button type="button" class="release-entry${highlightedModel===e.id ? ' is-highlighted' : ''}" data-release-model="${e.id}" aria-pressed="${highlightedModel===e.id}" aria-label="${esc(e.name)} · ${esc(vendorHint)}"><span class="release-title"><strong>${esc(e.name)}</strong> <span class="new-tag">${t('NEU','NEW')}</span></span><span class="release-meta">${esc(e.meta)}</span><span class="release-scores">${esc(e.scores)}${vendorBadge()}</span><span class="release-note">${esc(e.note)}</span><span class="release-hint">${esc(vendorHint)}</span></button>`).join('')}</div></section>`;
  }
  function highlightTarget() {
    const targets=[...root.querySelectorAll(`[data-model-id="${highlightedModel}"]`)].filter(el=>!el.matches('.release-entry')&&el.getClientRects().length);
    return targets.find(el=>el.matches('#relay-chart .pt'))
      || targets.find(el=>el.matches('#thread-chart .pt'))
      || targets.find(el=>el.matches('td[data-model-id]'))
      || targets.find(el=>el.matches('.panel .pt'))
      || targets.find(el=>el.matches(':is(.satbar-row,[data-tip])'))
      || null;
  }
  function render() {
    const filtered=models.filter(m=>(state.provider==='all'||state.provider===m.org)
      && (state.filter==='all'||(state.filter==='open'?m.open_weights:best.get(m.org)===m)));
    const ids=new Set(filtered.map(m=>m.id));
    const data=scores.filter(s=>ids.has(s.model_id)).map(s=>({
      m:byModel.get(s.model_id), value:s.score, id:s.benchmark_id, label:byBenchmark.get(s.benchmark_id).name,
      unit:s.benchmark_id===aa?'':' %', source:s.source||noSource, vendor:isVendorReported(s,byModel.get(s.model_id)),
    }));
    const modelsWith=(key,unit='')=>filtered.filter(m=>Number.isFinite(m[key])).map(m=>({m,value:m[key],unit,vendor:isVendorReported(m,m)}));
    const index=modelsWith('unified_index');
    const costs=modelsWith('price_per_1m_tokens_usd',' USD').filter(p=>p.value>0);
    const high=points=>points.reduce((a,b)=>!a||b.value>a.value?b:a,null);
    const record=high(index);
    const top=b=>high(data.filter(p=>p.id===b.id));
    const arch=top(byBenchmark.get('arch_bench_v1'));
    const bars=benchmarks.filter(b=>b.saturation_threshold!=null&&b.id!=='arch_bench_v1').map(b=>{
      const winner=top(b);
      return `<div class="satbar-row${winner?.m.id===highlightedModel ? ' is-highlighted' : ''}"${winner ? ` data-model-id="${esc(winner.m.id)}"` : ''} title="${esc(b.name)} · ${esc(winner?.m.name)} · ${b.saturation_threshold} %"><span>${b.name.startsWith('Humanity')?'HLE':esc(b.name.split(' ')[0])}</span>
      <div class="track"><i style="width:${winner?.value??0}%"></i><span style="left:${b.saturation_threshold}%"></span></div><b>${fmt(winner?.value)}</b></div>`;
    }).join('');
    const rows=benchmarks.map(b=>{
      const points=data.filter(p=>p.id===b.id);
      const cells=years.map(yr=>{
        const peak=high(points.filter(p=>year(p.m)<=yr));
        const hit=peak&&b.saturation_threshold!=null&&peak.value>=b.saturation_threshold;
        const classes=[hit?'reached':'',peak?.m.id===highlightedModel?'is-highlighted':''].filter(Boolean).join(' ');
        return `<td${classes ? ` class="${classes}"` : ''}${peak ? ` data-model-id="${esc(peak.m.id)}"` : ''} title="${esc(peak?.m.name)}">${fmt(peak?.value)}${hit?' ✓':''}</td>`;
      });
      return `<tr><th scope="row">${esc(b.name)}</th><td>${fmt(b.saturation_threshold)}</td>${cells.join('')}</tr>`;
    });
    const entries=museum[0].entries;
    const mini=[entries[0],entries[1],entries.at(-3),entries.at(-1)].map(e=>`<figure><div aria-hidden="true">${e.content}</div><figcaption>${e.year}${isCodex(e)?' · Codex':''}</figcaption></figure>`).join('');
    const panels=benchmarks.filter(b=>state.benchmark==='all'||state.benchmark===b.id);
    const isBench=state.metric==='bench';
    const isMetr=state.metric==='metr';
    const indexTicks=[60,90,120,150,180];
    const details=isBench?panels.map(b=>{
      const points=data.filter(p=>p.id===b.id);
      return `<article class="panel"><div class="row"><h3>${esc(b.name)}</h3><small>${b.id===aa?t('Punkte','Points'):'%'} · n = ${points.length}</small></div>
        ${!points.length && b.id==='arch_bench_v1'&&!scores.some(s=>s.benchmark_id===b.id)?`<p>${noArch}</p>`:plot(points,b.name,{threshold:b.saturation_threshold})}</article>`;
    }).join(''):`<article class="panel wide"><h3>${isMetr?t('METR · Minuten, logarithmisch','METR · minutes, log scale'):'Unified Index'}</h3>
      ${plot(isMetr?modelsWith('metr_horizon_minutes',' min'):index,isMetr?'METR':'Unified Index',{wide:true,log:isMetr,ticks:isMetr?[0.1,1,10,100,1000]:indexTicks})}</article>`;
    const sourceRows=data.filter(p=>!isBench||state.benchmark==='all'||state.benchmark===p.id).map(p=>
      `<tr${p.m.id===highlightedModel ? ' class="is-highlighted"' : ''} data-model-id="${esc(p.m.id)}"><th scope="row">${esc(p.m.name)}</th><td>${esc(p.label)}</td><td>${fmt(p.value)}${p.unit}</td><td>${esc(p.source)}${p.vendor ? vendorBadge() : ''}</td></tr>`);
    root.innerHTML=`<div class="row"><h1>AI Progress Atlas <span>2020–2026</span></h1>
      <nav><a href="#releases">${t('Releases','Releases')}</a><a href="#staffelstab">Benchmarks</a><a href="#saettigung">${matrix}</a><a href="#museum">Museum</a><a href="#method">${sources}</a></nav></div>
      <div class="row filters">${group('filter',filters,state.filter,t('Modelle','Models'))}
      <select data-key="provider" aria-label="${t('Anbieter','Provider')}">${options([['all',t('Alle Anbieter','All providers')],...providers.map(s=>[s,s])],state.provider)}</select>
      <output>${filtered.length} / ${models.length} ${t('Modelle','models')} · ${data.length} ${t('Messwerte','scores')}</output>
      <button data-key="reset">${t('Zurücksetzen','Reset')}</button></div>
      ${releasePanel()}
      <div class="dashboard">
        <article class="panel primary"><div><div class="row"><h2>Unified Index</h2><small>${index.length} / ${filtered.length} ${t('mit Index','indexed')}</small></div>
        <p>${t('Projekteigene Skala. Jeder Punkt steht für ein Modell, die Linie für den bisherigen Höchstwert.','Project-specific scale. Each dot represents a model. The line tracks the highest score so far.')}</p></div>
        <div id="thread-chart">${plot(index,'Unified Index',{main:true,ticks:indexTicks})}</div>
        <div>${record?`<div class="reading">${fmt(record.value)} · ${esc(record.m.name)}</div>`:''}
        <p>${t('Blau steht für geschlossene, Orange für offene Gewichte. Fehlende Indexwerte bleiben außen vor.','Blue marks closed weights and orange marks open weights. Models without an index are omitted.')}</p></div></article>
        <article class="panel" style="grid-area:median"><h3>${t('Median je Modelljahr','Median by release year')}</h3>
        ${plot(data.filter(p=>p.id!==aa),'Median',{median:true})}<p>${t('Große Punkte zeigen den Median der Prozentwerte. Die Testauswahl variiert.','Large dots mark the median percentage. The mix of tests varies.')}</p></article>
        <article class="panel" id="kosten" style="grid-area:cost"><h3>${price}</h3>${plot(costs,price,{log:true,ticks:[0.1,1,10,100]})}
        <p>${t('USD · logarithmische Skala · Mischpreise','USD · logarithmic scale · blended rates')}</p></article>
        <article class="panel" style="grid-area:museum"><h3><a href="#museum">${t('Ein Fahrrad, vier Jahre','One bicycle, four years')}</a></h3><div class="mini bicycle">${mini}</div>
        <p>${t('Drei Rekonstruktionen und eine neue Codex-Antwort.','Three reconstructions and a new Codex response.')}</p></article>
        <article class="panel" style="grid-area:sat"><h3><a href="#saettigung">${t('Bestwerte in %','Best scores in %')}</a></h3>${bars}
        <p>${t('Strich = Sättigungsschwelle','Marker = saturation threshold')}</p>
        <div class="arch"><strong>ArchBench Core v1</strong><p>${arch?fmt(arch.value)+' % · '+esc(arch.m.name):scores.some(s=>s.benchmark_id==='arch_bench_v1')?missing:noArch}</p></div></article>
      </div>
      <section class="block" id="staffelstab"><div class="row"><h2>${t('Modelle im Vergleich','Compare models')}</h2>${group('metric',modes,state.metric,t('Messgröße','Metric'))}</div>
      <p>${t('Die Zeitachse zeigt die Veröffentlichung des Modells. Tests können später erfolgt sein.','The timeline shows model release dates. Tests may have been run later.')}</p>
      ${isBench?`<select aria-label="Benchmark" data-key="benchmark">${options([['all',t('Alle Benchmarks','All benchmarks')],...benchmarks.map(b=>[b.id,b.name])],state.benchmark)}</select>`:''}
      <div class="details" id="relay-chart">${details}</div>
      <details id="score-sources"><summary>${t('Messwerte und Einzelquellen','Scores and individual sources')} (${sourceRows.length})</summary>${table([t('Modell','Model'),'Benchmark',t('Wert','Score'),t('Quelle','Source')],sourceRows,sources)}</details></section>
      <section class="block" id="saettigung"><h2>${matrix}</h2><p>${t('Bestwert aller bis zum jeweiligen Jahr veröffentlichten Modelle der Auswahl. Ein Haken markiert die erreichte Schwelle. Ein Strich steht für fehlende Daten.','Best result among selected models released by each year. A check marks a reached threshold. A dash means no data.')}</p>
      ${table(['Benchmark',t('Schwelle','Threshold'),...years],rows,matrix)}</section>
      <section class="block" id="museum"><h2>Output Museum</h2><p>${t('Vergleiche die historischen Rekonstruktionen mit Antworten aus dieser Codex-Sitzung. Codex läuft hier auf GPT-6. Die genaue Variante ist unbekannt, daher gibt es keinen eigenen Rang. Der Modellfilter gilt hier nicht.','Compare historical reconstructions with responses from this Codex session. Codex runs on GPT-6 here. The exact variant is unknown, so it has no separate ranking. Model filters do not apply. Original prompts, outputs and notes are in German.')}</p><div id="museum-viewer"></div></section>
      <section class="block methods" id="method"><h2>${sources}</h2>
      <p>${rawModels.length-models.length} ${t('Modelle sind später als der Stichtag datiert. Sie bleiben im Rohdaten-Download und sind aus den Grafiken ausgeschlossen.','models are dated after the cutoff. They remain in the raw downloads and are excluded from the charts.')}</p>
      <p>${t('Stand 15. Dezember 2026. Dieser kuratierte Datensatz kombiniert Herstellerangaben und Messungen von Artificial Analysis. Testbedingungen und Preisgewichtungen unterscheiden sich. Einige Daten sind nur auf den Monat genau.','Snapshot dated 15 December 2026. This curated dataset combines vendor reports and Artificial Analysis measurements. Test setups and price weightings vary. Some dates are precise only to the month.')}</p>
      <p>${t('Der Unified Index ist eine projektspezifische Skala mit Claude 3.5 Sonnet bei 130 und GPT-5 bei 150. „Beste je Anbieter“ wählt je Anbieter den höchsten vorhandenen Index. Der AA Intelligence Index zählt in Punkten.','The project’s Unified Index anchors Claude 3.5 Sonnet at 130 and GPT-5 at 150. “Best per provider” selects the highest recorded index per provider. The AA Intelligence Index uses points.')}</p>
      <p>${t('Die Modellbeispiele und Werte sind redaktionell zusammengestellt.','Examples and values are editorially curated.')} ${scores.filter(s=>!s.source).length} ${t('von','of')} ${scores.length} ${t('Werten fehlt eine Einzelquelle.','scores lack an individual source.')}</p>
      <nav>${['models','scores','benchmarks','museum'].map(k=>`<a href="data/${k}.json" download>${k}.json</a>`).join('')}</nav></section>
      <footer><nav><a href="${en?'/journal/index-en.html':'/journal/'}">Factual Horizons</a><a href="/privacy.html">${t('Datenschutz','Privacy')}</a><a href="${en?'/impressum-en.html':'/impressum.html'}">${t('Impressum','Legal notice')}</a></nav></footer>`;
    for(const id of ['staffelstab','museum']) {
      const title=root.querySelector('#'+id+' h2');
      const button=document.createElement('button');
      button.dataset.share=id;
      button.textContent=t('Link kopieren','Copy link');
      button.setAttribute('aria-live','polite');
      if(id==='museum') {
        const row=document.createElement('div');
        row.className='row';
        title.replaceWith(row);
        row.append(title,button);
      } else title.parentElement.append(button);
    }
    renderMuseum();
  }
  function update(key,value) {
    if(key==='position') position=Number(value);
    else if(key==='reset') Object.assign(state,{provider:'all',filter:'all',metric:'bench',benchmark:'all'});
    else state[key]=value;
    if(key==='prompt') position=null;
    syncSelection();
    if(['position','prompt'].includes(key)) renderMuseum();
    else render();
    const controls=[...root.querySelectorAll('[data-key]')];
    controls.find(el=>el.dataset.key===key&&(el.tagName==='SELECT'||el.dataset.value===value))?.focus({preventScroll:true});
  }
  root.addEventListener('click',async e=>{
    const share=e.target.closest('[data-share]');
    if(share) {
      const link=syncSelection(share.dataset.share);
      try {
        await navigator.clipboard.writeText(link);
        share.textContent=t('Link kopiert','Link copied');
        setTimeout(()=>{share.textContent=t('Link kopieren','Copy link')},1800);
      } catch { window.prompt(t('Link kopieren','Copy link'),link); }
      return;
    }
    const release=e.target.closest('[data-release-model]');
    if(release) {
      const modelId=release.dataset.releaseModel;
      if(!releaseModelIds.includes(modelId)) return;
      highlightedModel=highlightedModel===modelId ? null : modelId;
      if(highlightedModel) Object.assign(state,{provider:'all',filter:'all',metric:'bench',benchmark:'all'});
      syncSelection();
      render();
      root.querySelector(`[data-release-model="${modelId}"]`)?.focus({preventScroll:true});
      if(!highlightedModel) return;
      let target=highlightTarget();
      if(!target) {
        const details=root.querySelector('#score-sources');
        if(details) {
          details.open=true;
          target=root.querySelector(`#score-sources tr[data-model-id="${highlightedModel}"]`);
        }
      }
      target?.scrollIntoView({block:'center'});
      return;
    }
    const button=e.target.closest('button[data-key]');
    if(button) update(button.dataset.key,button.dataset.value);
  });
  root.addEventListener('change',e=>{
    if(e.target.matches('select[data-key]')) update(e.target.dataset.key,e.target.value);
  });
  root.addEventListener('input',e=>{
    if(!e.target.matches('.range')) return;
    position=Number(e.target.value);
    syncSelection();
    renderMuseum(e.target);
  });
  matchMedia('(max-width:599px)').addEventListener('change', render);
  render();
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
start().catch(error=>{
  console.error(error);
  root.innerHTML=`<p role="alert">${t('Daten konnten nicht geladen werden.','Unable to load data.')} <a href="">${t('Erneut versuchen','Retry')}</a></p>`;
});
