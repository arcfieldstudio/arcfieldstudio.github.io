/*
 * Arcfield Studio & Werk — Interaktive Topografie, Projekt-Bühne, Live-Status & Alpha-Formular.
 * Reines Vanilla JS, keine externen Abhängigkeiten, 60fps & prefers-reduced-motion-sicher.
 */
(function () {
  'use strict';

  var language = document.documentElement.lang === 'en' ? 'en' : 'de';
  var PHASES = {
    de: {
      'konzept': 'Konzept',
      'prototyp': 'Prototyp',
      'alpha': 'Alpha',
      'closed-beta': 'Alpha-Test',
      'closed-beta-pending': 'Alpha-Test-Anmeldung',
      'store-release': 'Store-Release',
      'live': 'Live (Web)'
    },
    en: {
      'konzept': 'Concept',
      'prototyp': 'Prototype',
      'alpha': 'Alpha',
      'closed-beta': 'Alpha test',
      'closed-beta-pending': 'Alpha sign-up',
      'store-release': 'Store release',
      'live': 'Live (web)'
    }
  };

  var PHASE_CLASS = {
    'konzept': 'pill-konzept',
    'prototyp': 'pill-prototyp',
    'alpha': 'pill-alpha',
    'closed-beta': 'pill-closed-beta',
    'closed-beta-pending': 'pill-alpha',
    'store-release': 'pill-store-release',
    'live': 'pill-store-release'
  };

  var WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
  var FORM_MESSAGES = {
    de: {
      inactive: 'Formular ist noch nicht aktiviert.',
      email: 'Bitte gib deine gültige Google-Play-Gmail-Adresse an.',
      consent: 'Bitte bestätige die Einwilligung gemäß Datenschutzerklärung.',
      sending: 'Anfrage wird gesendet …',
      success: 'Anfrage erfasst. Die Alpha-Einladung kommt per E-Mail von hello@arcfield.studio.',
      error: 'Fehler beim Senden',
      fallback: '. Alternativ gern direkt an hello@arcfield.studio schreiben.',
      rejected: 'Übermittlung abgelehnt'
    },
    en: {
      inactive: 'The sign-up form is not available yet.',
      email: 'Enter the valid Gmail address linked to your Google Play account.',
      consent: 'Please confirm your consent as described in the privacy policy.',
      sending: 'Sending your request …',
      success: 'Request received. The Alpha invitation will be sent by hello@arcfield.studio.',
      error: 'Unable to send your request',
      fallback: '. You can also email hello@arcfield.studio directly.',
      rejected: 'Submission rejected'
    },
    fr: {
      inactive: 'Le formulaire d’inscription n’est pas encore disponible.',
      email: 'Saisissez une adresse Gmail valide liée à votre compte Google Play.',
      consent: 'Veuillez confirmer votre consentement conformément à la politique de confidentialité.',
      sending: 'Envoi de votre demande…',
      success: 'Demande reçue. L’invitation Alpha sera envoyée par hello@arcfield.studio.',
      error: 'Échec de l’envoi',
      fallback: '. Vous pouvez aussi écrire directement à hello@arcfield.studio.',
      rejected: 'Demande refusée'
    },
    es: {
      inactive: 'El formulario de inscripción aún no está disponible.',
      email: 'Introduce un Gmail válido vinculado a tu cuenta de Google Play.',
      consent: 'Confirma tu consentimiento según la política de privacidad.',
      sending: 'Enviando tu solicitud…',
      success: 'Solicitud recibida. hello@arcfield.studio te enviará la invitación Alpha.',
      error: 'No se pudo enviar la solicitud',
      fallback: '. También puedes escribir directamente a hello@arcfield.studio.',
      rejected: 'Solicitud rechazada'
    },
    hi: {
      inactive: 'साइन-अप फ़ॉर्म अभी उपलब्ध नहीं है।',
      email: 'अपने Google Play खाते से जुड़ा मान्य Gmail पता दर्ज करें।',
      consent: 'कृपया गोपनीयता नीति के अनुसार अपनी सहमति की पुष्टि करें।',
      sending: 'आपका अनुरोध भेजा जा रहा है…',
      success: 'अनुरोध मिल गया। Alpha निमंत्रण hello@arcfield.studio से ईमेल किया जाएगा।',
      error: 'अनुरोध भेजा नहीं जा सका',
      fallback: '. आप सीधे hello@arcfield.studio पर ईमेल भी कर सकते हैं।',
      rejected: 'अनुरोध अस्वीकार किया गया'
    },
    zh: {
      inactive: '报名表暂不可用。',
      email: '请输入与 Google Play 账号关联的有效 Gmail 地址。',
      consent: '请确认您已阅读并同意隐私政策。',
      sending: '正在发送报名信息…',
      success: '已收到报名。测试链接将由 hello@arcfield.studio 通过电子邮件发送。',
      error: '报名发送失败',
      fallback: '。您也可以直接发送邮件至 hello@arcfield.studio。',
      rejected: '报名未通过'
    },
    ja: {
      inactive: '参加登録フォームは現在ご利用いただけません。',
      email: 'Google Play アカウントに登録した有効な Gmail アドレスを入力してください。',
      consent: 'プライバシーポリシーに基づく同意を確認してください。',
      sending: '参加登録を送信しています…',
      success: '参加登録を受け付けました。Alpha テストの招待を hello@arcfield.studio からメールでお送りします。',
      error: '送信できませんでした',
      fallback: '。hello@arcfield.studio へ直接メールすることもできます。',
      rejected: '参加登録が拒否されました'
    }
  };

  var ALPHA_SUCCESS_MESSAGES = {
    de: 'Anfrage erfasst. Die Alpha-Einladung kommt per E-Mail von hello@arcfield.studio.',
    en: 'Request received. The Alpha invitation will be sent by hello@arcfield.studio.',
    fr: 'Demande reçue. L’invitation Alpha sera envoyée par hello@arcfield.studio.',
    es: 'Solicitud recibida. hello@arcfield.studio te enviará la invitación Alpha.',
    hi: 'अनुरोध मिल गया। Alpha निमंत्रण hello@arcfield.studio से ईमेल किया जाएगा।',
    zh: '已收到报名。Alpha 测试邀请将由 hello@arcfield.studio 通过电子邮件发送。',
    ja: '参加登録を受け付けました。Alpha テストの招待を hello@arcfield.studio からメールでお送りします。'
  };

  document.addEventListener('arcfield:language-change', function (event) {
    if (event.detail && Object.prototype.hasOwnProperty.call(FORM_MESSAGES, event.detail)) {
      language = event.detail;
    }
  });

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

  function renderPill(phase) {
    var known = Object.prototype.hasOwnProperty.call(PHASES[language], phase);
    var label = known ? PHASES[language][phase] : String(phase || '');
    var cssClass = known ? PHASE_CLASS[phase] : 'pill-konzept';
    return '<span class="pill ' + cssClass + '"><span class="pill-dot" aria-hidden="true"></span>' + esc(label) + '</span>';
  }

  /* ===================== 1. TOPOGRAPHIC CONTOUR CANVAS ==================== */
  function initTopoCanvas() {
    var canvas = document.getElementById('topo-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = 0;
    var height = 0;
    var mouseX = 0.65;
    var mouseY = 0.35;
    var targetX = 0.65;
    var targetY = 0.35;
    var time = 0;
    var visible = true;
    var rafId = 0;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(260, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) drawFrame();
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      var lines = 11;
      var steps = Math.max(48, Math.round(width / 22));
      var mx = mouseX * width;
      var my = mouseY * height;

      for (var i = 0; i < lines; i++) {
        var norm = i / (lines - 1);
        var baseY = height * (0.14 + norm * 0.76);
        ctx.beginPath();

        for (var s = 0; s <= steps; s++) {
          var x = (s / steps) * width;
          var nx = s / steps;
          // Sanfte topografische Höhenwellen (Architektur / Terrain-Anmutung)
          var wave =
            Math.sin(nx * 5.2 + i * 0.55 + time * 0.35) * 22 +
            Math.cos(nx * 9.6 - i * 0.42 + time * 0.22) * 10 +
            Math.sin(nx * 2.4 + norm * 3.1) * 16;

          var dx = x - mx;
          var dy = baseY - my;
          var dist = Math.sqrt(dx * dx + dy * dy);
          var influence = Math.max(0, 1 - dist / 340);
          var lift = -influence * influence * 28;

          var y = baseY + wave + lift;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        // Hauchfeine architektonische Linien (stärker im Mittelbereich)
        var alpha = 0.045 + Math.sin(norm * Math.PI) * 0.055;
        ctx.strokeStyle = i % 4 === 0
          ? 'rgba(13, 107, 118, ' + (alpha + 0.035).toFixed(3) + ')'
          : 'rgba(15, 23, 34, ' + alpha.toFixed(3) + ')';
        ctx.lineWidth = i % 4 === 0 ? 1.15 : 0.85;
        ctx.stroke();
      }
    }

    function tick() {
      if (!visible) return;
      mouseX += (targetX - mouseX) * 0.06;
      mouseY += (targetY - mouseY) * 0.06;
      time += 0.012;
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    }

    var hero = canvas.parentElement;
    if (hero && !reduced) {
      hero.addEventListener('pointermove', function (e) {
        var rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        targetX = (e.clientX - rect.left) / rect.width;
        targetY = (e.clientY - rect.top) / rect.height;
      }, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0] && entries[0].isIntersecting;
        if (visible && !reduced && !rafId) {
          rafId = window.requestAnimationFrame(tick);
        } else if (!visible && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }, { threshold: 0.02 });
      io.observe(canvas);
    }

    window.addEventListener('resize', resize, { passive: true });
    resize();
    if (!reduced) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  /* ===================== 2. INTERACTIVE HERO STAGE ======================== */
  function initHeroStage() {
    var card = document.getElementById('hero-stage-card');
    if (!card) return;
    var tabs = card.querySelectorAll('[role="tab"]');
    var panels = card.querySelectorAll('[role="tabpanel"]');

    function activate(targetId, world) {
      card.setAttribute('data-world', world || 'igt');
      for (var i = 0; i < tabs.length; i++) {
        var selected = tabs[i].getAttribute('aria-controls') === targetId;
        tabs[i].setAttribute('aria-selected', String(selected));
      }
      for (var j = 0; j < panels.length; j++) {
        panels[j].hidden = panels[j].id !== targetId;
      }
    }

    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        activate(this.getAttribute('aria-controls'), this.getAttribute('data-world'));
      });
    }
  }

  /* ===================== 3. LIVE STATUS & BETA DATA ======================= */
  function updateStand(stand) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(stand))) return;
    var nodes = document.querySelectorAll('[data-stand]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = stand;
    }
  }

  function renderStatusStrip(projekte) {
    var strip = document.getElementById('status-strip-items');
    if (!strip || !Array.isArray(projekte)) return;
    var lastGroup = '';
    var parts = [];
    for (var i = 0; i < projekte.length; i++) {
      var p = projekte[i];
      var group = p.bereich === 'Arcfield Studio' ? 'games' : 'platforms';
      if (lastGroup && group !== lastGroup) {
        parts.push('<span class="status-divider" aria-hidden="true"></span>');
      }
      lastGroup = group;
      var name = String(p.name || '');
      var rawLink = language === 'en' && p.link_en ? p.link_en : p.link;
      var link = String(rawLink || '').trim();
      if (language === 'en' && !p.link_en && /^[a-z0-9-]+\.html$/i.test(link) && !/-en\.html$/i.test(link)) {
        link = link.replace(/\.html$/i, '-en.html');
      }
      var titleHtml = link && !isPlaceholder(link)
        ? '<a href="' + esc(link) + '" style="color:inherit;text-decoration:none;"><strong>' + esc(name) + '</strong></a>'
        : '<strong>' + esc(name) + '</strong>';
      parts.push('<span class="status-item">' + titleHtml + ' ' + renderPill(p.phase) + '</span>');
    }
    strip.innerHTML = parts.join('');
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
      testerText.textContent = language === 'en'
        ? 'In Play test: ' + testerCur + ' / ' + testerMin + ' required (target: ' + testerBuf + ')'
        : 'Im Play-Test: ' + testerCur + ' / ' + testerMin + ' Pflicht (Ziel: ' + testerBuf + ')';
    }
    var testerBar = document.getElementById('beta-tester-bar');
    if (testerBar) testerBar.style.width = Math.max(0, Math.min(100, Math.round((testerCur / testerBuf) * 100))) + '%';

    var daysText = document.getElementById('beta-days-value');
    if (daysText) daysText.textContent = language === 'en'
      ? daysCur + ' / ' + daysGoal + ' days enrolled'
      : daysCur + ' / ' + daysGoal + ' Tage angemeldet';
    var daysBar = document.getElementById('beta-days-bar');
    if (daysBar) daysBar.style.width = Math.max(0, Math.min(100, Math.round((daysCur / daysGoal) * 100))) + '%';

    var statusBadge = document.getElementById('beta-live-status');
    if (statusBadge && beta.status) {
      statusBadge.textContent = language === 'en'
        ? String(beta.status_en || beta.status)
        : String(beta.status || '');
    }

    var optInUrl = String(beta.play_opt_in_url || '').trim();
    var optInSlot = document.getElementById('play-optin-cta');
    if (optInSlot && /^https?:\/\//i.test(optInUrl) && !isPlaceholder(optInUrl)) {
      optInSlot.outerHTML = '<a id="play-optin-cta" class="btn btn-glass" href="' + esc(optInUrl) + '" target="_blank" rel="noopener noreferrer">' +
        (language === 'en' ? 'Open Play test (after invitation) →' : 'Google Play-Test öffnen (nach Freischaltung) →') + '</a>';
    }
  }

  function renderBentoBetas(betas) {
    if (!betas || typeof betas !== 'object') return;
    var map = [
      { key: 'iron-grid-tactics', prefix: 'bento-igt' },
      { key: 'circuit-atlas', prefix: 'bento-ca' }
    ];
    for (var i = 0; i < map.length; i++) {
      var b = betas[map[i].key];
      if (!b) continue;
      var cur = Number(b.tester_aktuell) || 0;
      var min = Number(b.tester_ziel_min) || 12;
      var pct = Math.max(0, Math.min(100, Math.round((cur / min) * 100)));
      var countEl = document.getElementById(map[i].prefix + '-count');
      if (countEl) {
        countEl.textContent = language === 'en'
          ? cur + ' / ' + min + ' Testers'
          : cur + ' / ' + min + ' Tester';
      }
      var barEl = document.getElementById(map[i].prefix + '-bar');
      if (barEl) barEl.style.width = pct + '%';
      var badgeEl = document.getElementById(map[i].prefix + '-badge');
      if (badgeEl && (b.status || b.status_en)) {
        badgeEl.textContent = language === 'en'
          ? String(b.status_en || b.status)
          : String(b.status || '');
      }
    }
  }

  function initBentoFilters() {
    var grid = document.getElementById('workbench-bento');
    var bar = document.querySelector('.wb-filters');
    if (!grid || !bar) return;
    var buttons = bar.querySelectorAll('[data-bento-filter]');
    var cards = grid.querySelectorAll('[data-bento-cat]');

    function applyFilter(cat) {
      var isAll = !cat || cat === 'all';
      grid.classList.toggle('is-filtered', !isAll);
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-bento-filter') === (isAll ? 'all' : cat)));
      }
      for (var j = 0; j < cards.length; j++) {
        var cardCat = cards[j].getAttribute('data-bento-cat') || '';
        cards[j].hidden = !isAll && cardCat.split(/\s+/).indexOf(cat) === -1;
      }
    }

    for (var k = 0; k < buttons.length; k++) {
      buttons[k].addEventListener('click', function () {
        applyFilter(this.getAttribute('data-bento-filter'));
      });
    }
  }

  function loadStatus() {
    var needsStatus = document.getElementById('status-strip-items') ||
      document.getElementById('beta-tester-value') ||
      document.getElementById('play-optin-cta') ||
      document.getElementById('bento-igt-count') ||
      document.getElementById('bento-ca-count');
    if (!needsStatus) return;

    try {
      fetch('/data/status.json', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
          if (!data) return;
          updateStand(data.stand);
          if (Array.isArray(data.projekte)) renderStatusStrip(data.projekte);
          if (data.betas) renderBentoBetas(data.betas);
          var betaKey = document.body && document.body.getAttribute('data-beta-key');
          var betaData = betaKey && data.betas && data.betas[betaKey] ? data.betas[betaKey] : data.beta;
          if (betaData) renderBetaProgress(betaData);
        })
        .catch(function () {
          // Statischer HTML-Fallback bleibt unverändert sichtbar.
        });
    } catch (e) {
      // Statischer HTML-Fallback bleibt unverändert sichtbar.
    }
  }

  /* ===================== 4. WEB3FORMS BETA SIGNUP ========================= */
  function initBetaForm() {
    var form = document.getElementById('beta-form') || document.getElementById('alpha-form');
    var statusEl = document.getElementById('beta-status') || document.getElementById('alpha-status');
    if (!form || !statusEl) return;

    var submit = form.querySelector('button[type="submit"]');
    var liveEl = document.getElementById('beta-live') || document.getElementById('alpha-live');
    var keyField = form.querySelector('[name="access_key"]');
    var key = keyField ? String(keyField.value || '').trim() : '';
    var active = !!key && key !== 'YOUR_ACCESS_KEY_HERE' && !/PLATZHALTER|TODO/i.test(key);

    if (active) {
      form.setAttribute('method', 'post');
      form.setAttribute('action', WEB3FORMS_ENDPOINT);
      if (submit) submit.disabled = false;
    } else {
      if (submit) submit.disabled = true;
    }

    function message(text, state, field) {
      var invalid = form.querySelectorAll('[aria-invalid="true"]');
      for (var i = 0; i < invalid.length; i++) invalid[i].removeAttribute('aria-invalid');
      if (field && field.setAttribute) field.setAttribute('aria-invalid', 'true');
      statusEl.textContent = text;
      if (liveEl) liveEl.textContent = text;
      if (state) statusEl.setAttribute('data-state', state);
      else statusEl.removeAttribute('data-state');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      message('', '');

      if (!active) {
        message(FORM_MESSAGES[language].inactive, 'error');
        return;
      }

      var email = form.elements.email;
      var consent = form.elements.consent;
      var device = form.elements.device;

      if (!email || !email.value.trim() || !email.checkValidity()) {
        message(FORM_MESSAGES[language].email, 'error', email);
        return;
      }
      if (!consent || !consent.checked) {
        message(FORM_MESSAGES[language].consent, 'error', consent);
        return;
      }

      try {
        message(FORM_MESSAGES[language].sending, '');
        if (submit) submit.disabled = true;
        var data = new FormData(form);
        if (device && !device.value) data.delete('device');

        fetch(WEB3FORMS_ENDPOINT, { method: 'POST', body: data })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (result) {
            if (result && result.success === false) throw new Error(result.message || FORM_MESSAGES[language].rejected);
            form.reset();
            var successMessage = document.body.classList.contains('alpha-hub')
              ? ALPHA_SUCCESS_MESSAGES[language]
              : FORM_MESSAGES[language].success;
            message(successMessage || FORM_MESSAGES[language].success, 'success');
          })
          .catch(function (error) {
            var detail = error && error.message ? ' (' + error.message + ')' : '';
            message(FORM_MESSAGES[language].error + detail + FORM_MESSAGES[language].fallback, 'error');
          })
          .finally(function () {
            if (submit) submit.disabled = false;
          });
      } catch (e) {
        if (submit) submit.disabled = false;
        message(FORM_MESSAGES[language].error + FORM_MESSAGES[language].fallback, 'error');
      }
    });
  }

  /* ===================== 5. SCROLL REVEAL ================================= */
  function initReveal() {
    var nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return;
    if ((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || !('IntersectionObserver' in window)) {
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.add('is-visible');
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          entries[k].target.classList.add('is-visible');
          observer.unobserve(entries[k].target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    for (var m = 0; m < nodes.length; m++) observer.observe(nodes[m]);
  }

  function init() {
    initTopoCanvas();
    initHeroStage();
    initBentoFilters();
    initReveal();
    loadStatus();
    initBetaForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
