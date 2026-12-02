(function () {
  'use strict';

  var path = window.location.pathname;
  var file = path.substring(path.lastIndexOf('/') + 1) || 'index.html';
  var defaultPages = {
    'index.html': 'index-en.html',
    'iron-grid-tactics.html': 'iron-grid-tactics-en.html',
    'circuit-atlas.html': 'circuit-atlas-en.html',
    'impressum.html': 'impressum-en.html'
  };
  var englishPages = {
    'index-en.html': 'index.html',
    'iron-grid-tactics-en.html': 'iron-grid-tactics.html',
    'circuit-atlas-en.html': 'circuit-atlas.html',
    'impressum-en.html': 'impressum.html'
  };
  var requested = new URLSearchParams(window.location.search).get('lang');
  var stored = '';

  try {
    stored = window.localStorage.getItem('arcfield-language') || '';
  } catch (error) {
    stored = '';
  }

  if (requested === 'en' || requested === 'de') {
    stored = requested;
    try {
      window.localStorage.setItem('arcfield-language', requested);
    } catch (error) {
      // Language switching still works for the current page if storage is unavailable.
    }
  } else if (!stored && englishPages[file]) {
    stored = 'en';
    try {
      window.localStorage.setItem('arcfield-language', 'en');
    } catch (error) {
      // Direct links to an English page should remain in English.
    }
  }

  var language = stored || (/^en(?:-|$)/i.test(navigator.language || '') ? 'en' : 'de');

  if (file === 'index.html' && path.endsWith('/')) {
    file = 'index.html';
  }

  if (/\/gametest\/?$/.test(path)) {
    window.location.replace('../iron-grid-tactics' + (language === 'en' ? '-en' : '') + '.html#beta-anmeldung');
    return;
  }

  if (defaultPages[file]) {
    if (language === 'en') {
      window.location.replace(defaultPages[file] + window.location.search + window.location.hash);
      return;
    }
  } else if (englishPages[file] && language === 'de') {
    window.location.replace(englishPages[file] + window.location.search + window.location.hash);
    return;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var links = document.querySelectorAll('[data-language-choice]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function () {
        try {
          window.localStorage.setItem('arcfield-language', this.getAttribute('data-language-choice'));
        } catch (error) {
          // The destination page remains available without persisted preference.
        }
      });
    }
  });
})();
