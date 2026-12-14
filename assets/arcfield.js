(() => {
  const root = document.documentElement;
  const header = document.querySelector('.af-header');
  if (!header) return;

  const settings = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* Optional persistence. */ }
    },
  };
  const query = new URLSearchParams(location.search);
  const recentKey = 'arcfield-recent-tools';
  function recentTools() {
    try {
      return JSON.parse(settings.get(recentKey)).filter(path => typeof path==='string' && /^\/tools\/[a-z0-9-]+\/$/.test(path)).slice(0,3);
    } catch { return []; }
  }
  const route = location.pathname.replace(/index\.html$/, '');
  if (/^\/tools\/[a-z0-9-]+\/$/.test(route)) {
    settings.set(recentKey, JSON.stringify([route,...recentTools().filter(p=>p!==route)].slice(0,3)));
  }
  const recent = document.querySelector('.af-recent');
  if (recent) {
    const links = [...document.querySelector('#af-tool-links').content.querySelectorAll('a')];
    function showRecent() {
      const items = recentTools().map(path=>links.find(a=>a.getAttribute('href')===path)).filter(Boolean);
      recent.querySelector('nav').replaceChildren(...items);
      recent.hidden = !items.length;
    }
    recent.querySelector('button').addEventListener('click',()=>{
      settings.set(recentKey,'[]');
      showRecent();
      document.querySelector('[data-af-open-search]').focus();
    });
    addEventListener('pageshow',showRecent);
    addEventListener('storage',showRecent);
    showRecent();
  }
  const available = { de: header.dataset.afDe, en: header.dataset.afEn };
  const normalizedPath = location.pathname.length > 1 ? location.pathname.replace(/\/$/, '') : location.pathname;
  const explicitPathLang = location.pathname === available.en ? 'en' : (available.de && !available.de.endsWith('/') && normalizedPath === available.de ? 'de' : null);
  const inlineLanguage = header.dataset.afLanguage === 'inline';
  const forced = query.get('lang');
  const stored = settings.get('arcfield-language');
  const preference = ['de', 'en'].includes(forced) ? forced : (explicitPathLang || (['de', 'en'].includes(stored) ? stored : null));
  const fallback = root.lang.startsWith('de') ? 'de' : 'en';
  let language = inlineLanguage && ['de', 'en'].includes(preference) ? preference : fallback;
  if (header.dataset.afLanguage === 'landing' && available[preference] && language !== preference) {
    const target = new URL(available[preference], location.href);
    query.forEach((value, key) => { if (key !== 'lang') target.searchParams.append(key, value); });
    target.searchParams.set('lang', preference);
    target.hash = location.hash;
    location.replace(target);
    return;
  }
  if (!['de', 'en'].includes(stored)) settings.set('arcfield-language', language);

  const icons = {
    search: '<circle cx="10.5" cy="10.5" r="6.25"/><path d="m15 15 4.5 4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42"/>',
    moon: '<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
  };
  const icon = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">' + icons[name] + '</svg>';
  const words = {
    de: { nav: 'Hauptnavigation', play: 'Spiele & Apps', search: 'Suche', hint: 'Werkzeug, Projekt oder Download finden', close: 'Schließen', language: 'Sprache', dark: 'Dunkle Ansicht', light: 'Helle Ansicht', empty: 'Keine passenden Einträge.', fetch: 'Suche wird geladen …', failure: 'Die Suche ist gerade nicht verfügbar. Beim nächsten Öffnen wird sie erneut geladen.' },
    en: { nav: 'Main navigation', play: 'Games & Apps', search: 'Search', hint: 'Find a tool, project or download', close: 'Close', language: 'Language', dark: 'Dark appearance', light: 'Light appearance', empty: 'No matching results.', fetch: 'Loading search …', failure: 'Search is temporarily unavailable. Reopen it to try again.' },
  };
  const nav = header.querySelector('.af-nav');
  const controls = header.querySelector('.af-controls');
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeToggle = document.createElement('button');
  themeToggle.type = 'button';
  themeToggle.className = 'af-control af-theme-toggle';
  const searchTrigger = document.createElement('button');
  searchTrigger.type = 'button';
  searchTrigger.className = 'af-control';
  searchTrigger.setAttribute('aria-haspopup', 'dialog');
  const languageControl = document.createElement('select');
  languageControl.className = 'af-control';
  for (const [value, name] of [['de', 'Deutsch'], ['en', 'English']]) {
    if (inlineLanguage || available[value]) languageControl.add(new Option(name, value));
  }
  controls.append(searchTrigger);
  if (languageControl.options.length > 1) controls.append(languageControl);
  controls.append(themeToggle);
  const privacyButtons = {
    de: document.querySelector('#btn-de'),
    en: document.querySelector('#btn-en'),
  };
  let syncingFromHeader = false;

  function applyTheme() {
    const storedTheme = settings.get('arcfield-theme');
    const dark = storedTheme === 'dark' || (storedTheme !== 'light' && systemTheme.matches);
    root.dataset.arcfieldTheme = dark ? 'dark' : 'light';
    root.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelectorAll('.af-thumb img').forEach(img=>{
      img.src=img.getAttribute('src').replace(/(?:-dark)?\.png$/,dark?'-dark.png':'.png');
    });
    if (header.dataset.afTheme === 'legacy') root.dataset.theme = root.dataset.arcfieldTheme;
    themeToggle.innerHTML = icon(dark ? 'sun' : 'moon');
    themeToggle.setAttribute('aria-label', dark ? words[language].light : words[language].dark);
    themeToggle.title = themeToggle.getAttribute('aria-label');
    document.dispatchEvent(new CustomEvent('arcfield:theme', { detail: root.dataset.arcfieldTheme }));
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'af-search-dialog';
  dialog.setAttribute('aria-label', words[language].search);
  dialog.innerHTML = '<div class="af-search-form"><input type="search" autocomplete="off" autofocus><button type="button" class="af-control">' + icon('close') + '</button></div><p class="af-search-status" role="status"></p><ul class="af-search-results"></ul>';
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const close = dialog.querySelector('button');
  const status = dialog.querySelector('[role="status"]');
  const results = dialog.querySelector('ul');
  const appleKeyboard = /Mac|iPhone|iPad/.test(navigator.platform);
  function updateLanguage() {
    const label = words[language];
    languageControl.setAttribute('aria-label', label.language);
    languageControl.value = language;
    nav.setAttribute('aria-label', label.nav);
    nav.querySelector('[data-af-play]').textContent = label.play;
    const keyName = appleKeyboard ? '⌘ K' : language === 'de' ? 'Strg K' : 'Ctrl K';
    searchTrigger.innerHTML = icon('search') + '<span class="af-search-caption">' + label.search + '</span><kbd>' + keyName + '</kbd>';
    searchTrigger.setAttribute('aria-label', label.search);
    searchTrigger.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
    dialog.setAttribute('aria-label', label.search);
    input.placeholder = label.hint;
    input.setAttribute('aria-label', label.hint);
    close.setAttribute('aria-label', label.close);
    applyTheme();
  }
  updateLanguage();
  themeToggle.addEventListener('click', () => {
    settings.set('arcfield-theme', root.dataset.arcfieldTheme === 'dark' ? 'light' : 'dark');
    applyTheme();
  });
  systemTheme.addEventListener('change', applyTheme);
  addEventListener('storage', (event) => {
    if (event.key === 'arcfield-theme') applyTheme();
  });
  languageControl.addEventListener('change', () => {
    const next = languageControl.value;
    settings.set('arcfield-language', next);
    settings.set('arcfield-alpha-language', next);
    if (inlineLanguage) {
      language = next;
      root.lang = next;
      syncingFromHeader = true;
      try { privacyButtons[next]?.click(); } finally { syncingFromHeader = false; }
      updateLanguage();
      document.dispatchEvent(new CustomEvent('arcfield:language', { detail: next }));
      return;
    }
    const target = new URL(available[next], location.href);
    new URLSearchParams(location.search).forEach((value, key) => { if (key !== 'lang') target.searchParams.append(key, value); });
    if (header.dataset.afLanguage === 'landing') target.searchParams.set('lang', next);
    target.hash = location.hash;
    location.assign(target);
  });
  function syncLanguageFromPrivacy(next) {
    if (syncingFromHeader) return;
    language = next;
    root.lang = next;
    settings.set('arcfield-language', next);
    settings.set('arcfield-alpha-language', next);
    updateLanguage();
    document.dispatchEvent(new CustomEvent('arcfield:language', { detail: next }));
  }
  privacyButtons.de?.addEventListener('click', () => syncLanguageFromPrivacy('de'));
  privacyButtons.en?.addEventListener('click', () => syncLanguageFromPrivacy('en'));
  if (header.dataset.afLanguage === 'alpha') {
    document.addEventListener('arcfield:language-change', (event) => {
      language = event.detail === 'de' ? 'de' : 'en';
      updateLanguage();
    });
  }

  let index;
  let loading;
  let previousFocus;
  const plain = (value) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  function renderResults() {
    if (!index) return;
    const terms = plain(input.value).trim().split(/\s+/).filter(Boolean);
    const matches = index.map((entry) => {
      const title = plain(entry.label[language]);
      const corpus = plain(Object.values(entry.label).join(' ') + ' ' + entry.terms);
      const score = terms.every((term) => corpus.includes(term))
        ? terms.reduce((sum, term) => sum + (title.startsWith(term) ? 5 : title.includes(term) ? 3 : 1), 0)
        : -1;
      return { entry, score };
    }).filter(({ score }) => score >= 0).sort((a, b) => b.score - a.score).slice(0, 9);
    status.textContent = matches.length ? '' : words[language].empty;
    results.replaceChildren(...matches.map(({ entry }) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const category = document.createElement('small');
      link.href = typeof entry.url === 'string' ? entry.url : entry.url[language];
      link.textContent = entry.label[language];
      category.textContent = entry.section;
      link.append(category);
      item.append(link);
      return item;
    }));
  }
  async function openSearch() {
    if (dialog.open) return;
    previousFocus = document.activeElement;
    dialog.showModal();
    input.focus();
    if (!index) {
      status.textContent = words[language].fetch;
      try {
        loading ??= fetch('/data/search-index.json').then((response) => {
          if (!response.ok) throw new Error('Search index unavailable');
          return response.json();
        });
        index = await loading;
      } catch {
        loading = undefined;
        status.textContent = words[language].failure;
        return;
      }
    }
    renderResults();
  }
  searchTrigger.addEventListener('click', openSearch);
  document.querySelectorAll('[data-af-open-search]').forEach((button) => button.addEventListener('click', openSearch));
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else void openSearch();
  }, { capture: true });
  input.addEventListener('input', renderResults);
  dialog.addEventListener('keydown', (event) => {
    const links = [...results.querySelectorAll('a')];
    const active = links.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' && links.length) {
      event.preventDefault();
      links[(active + 1) % links.length].focus();
    } else if (event.key === 'ArrowUp' && active >= 0) {
      event.preventDefault();
      (links[active - 1] ?? input).focus();
    } else if (event.key === 'Enter' && document.activeElement === input && links[0]) {
      event.preventDefault();
      links[0].click();
    }
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => previousFocus?.focus());
})();
