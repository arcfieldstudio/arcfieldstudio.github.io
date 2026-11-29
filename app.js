/*
 * Arcfield Studio — Live-Status, Beta-Formular, optionaler GitHub-Commit.
 * Vanilla JS, keine Abhängigkeiten. Jede Netzwerkaktion ist mit try/catch
 * abgesichert: Bei Fehlern bleibt der statische HTML-Fallback sichtbar.
 */
(function () {
  'use strict';

  var PHASES = {
    'konzept': 'Konzept',
    'prototyp': 'Prototyp',
    'alpha': 'Alpha',
    'closed-beta': 'Closed Beta',
    'store-release': 'Store-Release',
    'live': 'Live (Web)'
  };

  var PHASE_CLASS = {
    'konzept': 'pill-konzept',
    'prototyp': 'pill-prototyp',
    'alpha': 'pill-alpha',
    'closed-beta': 'pill-closed-beta',
    'store-release': 'pill-store-release',
    'live': 'pill-store-release'
  };

  // TODO: [PLATZHALTER: OWNER/REPO] — nur mit echter, geprüfter Repo-Kennung
  // aktivieren. Solange der Platzhalter steht, wird kein Request abgesetzt
  // und es wird keine Repo-URL erfunden.
  var GITHUB_REPO = 'YOUR_REPO_HERE';

  // Der Endpoint wird erst bei aktivem Access Key am Formular gesetzt.
  var WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isPlaceholder(value) {
    return /TODO|PLATZHALTER|YOUR_|\[|\]/i.test(String(value || ''));
  }

  function todoClass(value) {
    return isPlaceholder(value) ? ' todo' : '';
  }

  function renderPill(phase, since) {
    var known = Object.prototype.hasOwnProperty.call(PHASES, phase);
    var label = known ? PHASES[phase] : 'TODO: [PLATZHALTER: PHASE UNGÜLTIG]';
    var cssClass = known ? PHASE_CLASS[phase] : 'pill-unbekannt';
    var rawSince = String(since == null ? '' : since).trim();
    var sinceHtml = rawSince
      ? ' <span class="pill-since">seit ' + esc(rawSince) + '</span>'
      : '';
    return '<span class="pill ' + cssClass + '">' +
      '<span class="pill-dot" aria-hidden="true"></span>' +
      esc(label) + sinceHtml + '</span>';
  }

  function renderLink(rawLink, customCta) {
    var link = String(rawLink == null ? '' : rawLink).trim();
    var isExternal = /^https?:\/\//i.test(link);
    var isInternal = /^[a-z0-9._/-]+(?:\.html|\/)(?:#[a-z0-9_-]+)?$/i.test(link) || /^#[a-z0-9_-]+$/i.test(link);
    var usable = (isExternal || isInternal) && !isPlaceholder(link);
    if (usable) {
      var label = String(customCta || '').trim() || 'Projektseite →';
      var rel = isExternal ? ' rel="noopener noreferrer"' : '';
      return '<a href="' + esc(link) + '"' + rel + '>' + esc(label) + '</a>';
    }
    return '<span class="link-placeholder">[LINK FOLGT]</span>';
  }

  function renderCards(projekte, stand) {
    var grid = document.getElementById('project-grid');
    if (!grid) return;

    var html = projekte.map(function (p, i) {
      var project = p || {};
      var name = String(project.name || 'Unbenanntes Projekt');
      var bereich = String(project.bereich || '');
      var beschreibung = String(project.beschreibung || '');
      var notiz = String(project.notiz || '');
      var index = ('0' + (i + 1)).slice(-2);

      return '<article class="project-card">' +
        '<p class="card-index">' + esc(index) + (bereich ? ' · ' + esc(bereich) : '') + '</p>' +
        '<h3>' + esc(name) + '</h3>' +
        renderPill(project.phase, project.phase_seit) +
        (beschreibung ? '<p class="card-desc' + todoClass(beschreibung) + '">' + esc(beschreibung) + '</p>' : '') +
        '<p class="card-stand">Stand: ' + esc(stand) + '</p>' +
        (notiz ? '<p class="card-note' + todoClass(notiz) + '">' + esc(notiz) + '</p>' : '') +
        '<p class="card-action">' + renderLink(project.link, project.cta) + '</p>' +
        '</article>';
    }).join('');

    grid.innerHTML = html;
  }

  function renderBoard(projekte) {
    var body = document.getElementById('status-board-body');
    if (!body) return;

    body.innerHTML = projekte.map(function (p) {
      var project = p || {};
      var name = String(project.name || 'Unbenanntes Projekt');
      var seit = String(project.phase_seit || '—');
      var notiz = String(project.notiz || '—');
      var link = String(project.link || '').trim();
      var hasInternal = /^[a-z0-9._/-]+(?:\.html|\/)(?:#[a-z0-9_-]+)?$/i.test(link) || /^https?:\/\//i.test(link);
      var nameHtml = hasInternal && !isPlaceholder(link)
        ? '<a href="' + esc(link) + '">' + esc(name) + '</a>'
        : esc(name);

      return '<tr>' +
        '<th scope="row">' + nameHtml + '</th>' +
        '<td>' + renderPill(project.phase) + '</td>' +
        '<td class="mono' + todoClass(seit) + '">' + esc(seit) + '</td>' +
        '<td' + (isPlaceholder(notiz) ? ' class="todo"' : '') + '>' + esc(notiz) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderBetaProgress(beta) {
    if (!beta || typeof beta !== 'object') return;
    var testerCur = Number(beta.tester_aktuell) || 0;
    var testerMin = Number(beta.tester_ziel_min) || 12;
    var testerBuf = Number(beta.tester_ziel_puffer) || 18;
    var daysCur = Number(beta.tage_aktuell) || 0;
    var daysGoal = Number(beta.tage_ziel) || 14;

    var testerText = document.getElementById('beta-tester-value');
    if (testerText) {
      testerText.textContent = testerCur + ' / ' + testerMin + ' Pflicht (Ziel: ' + testerBuf + ')';
    }
    var testerBar = document.getElementById('beta-tester-bar');
    if (testerBar) {
      var pct = Math.max(0, Math.min(100, Math.round((testerCur / testerBuf) * 100)));
      testerBar.style.width = pct + '%';
    }

    var daysText = document.getElementById('beta-days-value');
    if (daysText) {
      daysText.textContent = daysCur + ' / ' + daysGoal + ' Tage';
    }
    var daysBar = document.getElementById('beta-days-bar');
    if (daysBar) {
      var dpct = Math.max(0, Math.min(100, Math.round((daysCur / daysGoal) * 100)));
      daysBar.style.width = dpct + '%';
    }

    var statusBadge = document.getElementById('beta-live-status');
    if (statusBadge && beta.status) {
      statusBadge.textContent = String(beta.status);
    }

    var optInUrl = String(beta.play_opt_in_url || '').trim();
    var optInSlot = document.getElementById('play-optin-cta');
    if (optInSlot && /^https?:\/\//i.test(optInUrl) && !isPlaceholder(optInUrl)) {
      optInSlot.outerHTML = '<a id="play-optin-cta" class="btn btn-secondary" href="' + esc(optInUrl) + '" target="_blank" rel="noopener noreferrer">Google Play Closed Beta öffnen →</a>';
    }
  }

  function updateStand(stand) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(stand))) return;
    var nodes = document.querySelectorAll('[data-stand]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = stand;
    }
  }

  function updateCount(projekte) {
    var nodes = document.querySelectorAll('[data-project-count]');
    var count = ('0' + projekte.length).slice(-2);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = count;
    }
  }

  function showHint(text) {
    var hint = document.getElementById('status-hinweis');
    if (!hint || !text) return;
    hint.textContent = text;
    hint.hidden = false;
  }

  function loadStatus() {
    var hasBoard = document.getElementById('project-grid') || document.getElementById('status-board-body');
    var hasBeta = document.getElementById('beta-tester-value') || document.getElementById('play-optin-cta');
    if (!hasBoard && !hasBeta) return;

    try {
      // Relative URL: funktioniert auf GitHub Pages unter /pfad/ unverändert.
      fetch('data/status.json', { cache: 'no-store' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (data) {
          if (!data || !Array.isArray(data.projekte)) {
            throw new Error('Ungültiges Status-Format');
          }
          var stand = String(data.stand || '');
          updateStand(stand);
          updateCount(data.projekte);
          if (hasBoard) {
            renderCards(data.projekte, stand);
            renderBoard(data.projekte);
          }
          if (data.beta) {
            renderBetaProgress(data.beta);
          }

          var hinweis = String(data.hinweis || '');
          if (data.status_verifiziert === false || hinweis) {
            showHint(hinweis || 'Hinweis: Phasen und Daten befinden sich noch in Prüfung.');
          }
        })
        .catch(function () {
          // Statischer HTML-Fallback bleibt untouched; keine Seite kaputt.
          showHint('Hinweis: Live-Status konnte nicht geladen werden. Der letzte statische Stand bleibt sichtbar.');
        });
    } catch (e) {
      showHint('Hinweis: Live-Status konnte nicht geladen werden. Der letzte statische Stand bleibt sichtbar.');
    }
  }

  function initBetaForm() {
    var form = document.getElementById('beta-form');
    var statusEl = document.getElementById('beta-status');
    if (!form || !statusEl) return;

    var submit = form.querySelector('button[type="submit"]');
    var liveEl = document.getElementById('beta-live');
    var keyField = form.querySelector('[name="access_key"]');
    var key = keyField ? String(keyField.value || '').trim() : '';
    var active = !!key && key !== 'YOUR_ACCESS_KEY_HERE' && !/PLATZHALTER|TODO/i.test(key);

    // Ohne JS gibt es kein Formular: HTML enthält weder action noch method und
    // der Button ist disabled. Erst ein gültiger Key aktiviert das Formular.
    if (active) {
      form.setAttribute('method', 'post');
      form.setAttribute('action', WEB3FORMS_ENDPOINT);
      if (submit) submit.disabled = false;
    } else {
      form.removeAttribute('method');
      form.removeAttribute('action');
      if (submit) submit.disabled = true;
    }

    function message(text, state, field) {
      var invalid = form.querySelectorAll('[aria-invalid="true"]');
      for (var i = 0; i < invalid.length; i++) {
        invalid[i].removeAttribute('aria-invalid');
      }
      if (field && field.setAttribute) field.setAttribute('aria-invalid', 'true');
      statusEl.textContent = text;
      if (liveEl) liveEl.textContent = text;
      if (state) {
        statusEl.setAttribute('data-state', state);
      } else {
        statusEl.removeAttribute('data-state');
      }
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      message('', '');

      if (!active) {
        message('Formular noch nicht aktiv: Bitte den Web3Forms Access Key in iron-grid-tactics.html eintragen.', 'error');
        if (submit) submit.disabled = true;
        return;
      }

      var email = form.elements.email;
      var consent = form.elements.consent;
      var device = form.elements.device;

      if (!email || !email.value.trim()) {
        message('Bitte gib deine E-Mail-Adresse an (Pflichtfeld).', 'error', email);
        return;
      }
      if (!email.checkValidity()) {
        message('Bitte gib eine gültige E-Mail-Adresse an.', 'error', email);
        return;
      }
      if (!consent || !consent.checked) {
        message('Bitte bestätige die Einwilligung in der Datenschutzerklärung (Pflichtfeld).', 'error', consent);
        return;
      }
      try {
        message('Anfrage wird gesendet …', '');
        var data = new FormData(form);
        if (device && !device.value) data.delete('device');

        fetch(WEB3FORMS_ENDPOINT, {
          method: 'POST',
          body: data
        })
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
          })
          .then(function (result) {
            if (result && result.success === false) {
              throw new Error(result.message || 'Übermittlung abgelehnt');
            }
            form.reset();
            message('Anfrage erfasst. Der Beta-Link kommt per E-Mail, sobald er freigegeben ist.', 'success');
          })
          .catch(function (error) {
            var detail = error && error.message ? ' (' + error.message + ')' : '';
            message('Fehler beim Senden' + detail + '. Bitte versuche es später erneut oder nutze die Kontaktangaben im Impressum.', 'error');
          });
      } catch (e) {
        message('Fehler beim Senden. Bitte versuche es später erneut oder nutze die Kontaktangaben im Impressum.', 'error');
      }
    });
  }

  function loadLastCommit() {
    var el = document.getElementById('last-commit');
    if (!el || !GITHUB_REPO || isPlaceholder(GITHUB_REPO)) return;

    try {
      fetch('https://api.github.com/repos/' + encodeURI(GITHUB_REPO) + '/commits?per_page=1', {
        headers: { 'Accept': 'application/vnd.github+json' }
      })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (commits) {
          if (!Array.isArray(commits) || !commits[0] || !commits[0].commit) return;
          var commit = commits[0];
          var sha = String(commit.sha || '').slice(0, 7);
          var headline = String(commit.commit.message || '').split('\n')[0];
          var date = commit.commit.committer && commit.commit.committer.date
            ? String(commit.commit.committer.date).slice(0, 10)
            : '';
          el.textContent = 'Letzter Commit: ' + sha + (headline ? ' — ' + headline : '') + (date ? ' (' + date + ')' : '');
          el.hidden = false;
        })
        .catch(function () {
          el.hidden = true;
        });
    } catch (e) {
      el.hidden = true;
    }
  }

  function initThemeToggle() {
    var root = document.documentElement;
    var btn = document.getElementById('theme-toggle');
    var stored = null;
    try {
      stored = localStorage.getItem('arcfield_theme');
    } catch (e) {
      stored = null;
    }
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var current = stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light');

    function apply(theme) {
      root.setAttribute('data-theme', theme);
      if (btn) {
        var isDark = theme === 'dark';
        btn.setAttribute('aria-pressed', String(isDark));
        btn.setAttribute('aria-label', isDark ? 'Zu hellem Design wechseln' : 'Zu dunklem Design wechseln');
        var label = btn.querySelector('.theme-label');
        if (label) label.textContent = isDark ? 'Light' : 'Dark';
      }
    }

    apply(current);

    if (btn) {
      btn.addEventListener('click', function () {
        current = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        apply(current);
        try {
          localStorage.setItem('arcfield_theme', current);
        } catch (e) {
          // ignore storage restrictions
        }
      });
    }
  }

  function initReveal() {
    var nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.add('is-visible');
      return;
    }
    if (!('IntersectionObserver' in window)) {
      for (var j = 0; j < nodes.length; j++) nodes[j].classList.add('is-visible');
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          entries[k].target.classList.add('is-visible');
          observer.unobserve(entries[k].target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });
    for (var m = 0; m < nodes.length; m++) observer.observe(nodes[m]);
  }

  function init() {
    initThemeToggle();
    initReveal();
    loadStatus();
    initBetaForm();
    loadLastCommit();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
