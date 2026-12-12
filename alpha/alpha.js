(function () {
  'use strict';

  var messages = {
    en: {
      title: 'Arcfield Alpha — Iron Grid Tactics & Circuit Atlas',
      description: 'Choose your game and sign up for the Android closed alpha of Iron Grid Tactics or Circuit Atlas.',
      skipLink: 'Skip to content',
      brandLabel: 'Arcfield — Home',
      navLabel: 'Main navigation',
      navSignup: 'Sign up ↓',
      languageLabel: 'Choose language',
      headlineFirst: 'Two games.',
      headlineSecond: 'One sign-up.',
      intro: 'Choose a game and enter the Gmail linked to Google Play.',
      gamesLabel: 'The games',
      igtAlt: 'Iron Grid Tactics: tactical 3D battlefield with tanks and a river',
      igtType: 'Turn-based 3D tactics',
      igtDescription: 'Five battlefields, a campaign and free skirmish. Play offline.',
      caAlt: 'Circuit Atlas: 3D race track with several cars',
      caType: 'Motorsport team manager',
      caDescription: 'A racing season with 3D races, tyre strategy and weather.',
      gameInfo: 'Explore the game',
      formTitle: 'Join the alpha',
      formIntro: 'Free to join. The invitation arrives by email after approval.',
      formSubject: 'Arcfield Studio — Closed alpha sign-up',
      gameField: 'Which game would you like to test?',
      gamePlaceholder: 'Choose a game',
      emailField: 'Google Play Gmail address',
      emailHint: 'Use the address linked to your Google Play account.',
      consentPrefix: 'I consent to using my email and game choice for alpha invitations. See the ',
      privacyLink: 'English privacy policy',
      consentSuffix: '.',
      consentHint: 'You may withdraw consent by email at any time; data will be deleted no later than 30 days after the test ends.',
      submitButton: 'Send sign-up',
      playNote: 'This form does not enrol you in the Google Play test. After receiving an invitation, you must opt in through Google Play.',
      footerPrivacy: 'Privacy',
      footerImprint: 'Imprint',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    },
    de: {
      title: 'Arcfield Alpha — Iron Grid Tactics & Circuit Atlas',
      description: 'Wähle dein Spiel und melde dich für die Android-Closed-Alpha von Iron Grid Tactics oder Circuit Atlas an.',
      skipLink: 'Zum Inhalt springen',
      brandLabel: 'Arcfield — Startseite',
      navLabel: 'Hauptnavigation',
      navSignup: 'Anmelden ↓',
      languageLabel: 'Sprache wählen',
      headlineFirst: 'Zwei Spiele.',
      headlineSecond: 'Eine Anmeldung.',
      intro: 'Wähle ein Spiel und nutze dein Google-Play-Gmail.',
      gamesLabel: 'Die Spiele',
      igtAlt: 'Iron Grid Tactics: taktisches 3D-Schlachtfeld mit Panzern und einem Fluss',
      igtType: 'Rundenbasierte 3D-Taktik',
      igtDescription: 'Fünf Schlachtfelder, Kampagne und freier Skirmish. Offline spielbar.',
      caAlt: 'Circuit Atlas: 3D-Rennstrecke mit mehreren Rennwagen',
      caType: 'Motorsport-Teammanager',
      caDescription: 'Eine Rennsaison mit 3D-Rennen, Reifenstrategie und Wetter.',
      gameInfo: 'Spiel ansehen',
      formTitle: 'Alpha testen',
      formIntro: 'Kostenlos. Der Einladungslink kommt nach Freigabe per E-Mail.',
      formSubject: 'Arcfield Studio — Closed-Alpha-Anmeldung',
      gameField: 'Welches Spiel möchtest du testen?',
      gamePlaceholder: 'Spiel auswählen',
      emailField: 'Google-Play-Gmail-Adresse',
      emailHint: 'Nutze die Adresse, die mit deinem Google-Play-Konto verknüpft ist.',
      consentPrefix: 'Ich stimme zu, dass E-Mail und Spielauswahl für Alpha-Einladungen genutzt werden. Siehe ',
      privacyLink: 'Datenschutzerklärung',
      consentSuffix: '.',
      consentHint: 'Widerruf jederzeit per E-Mail; Löschung spätestens 30 Tage nach Ende des Tests.',
      submitButton: 'Anmeldung senden',
      playNote: 'Die Formularanmeldung allein ist noch kein Google-Play-Opt-in. Nach der Einladung musst du dem Test im Play Store beitreten.',
      footerPrivacy: 'Datenschutz',
      footerImprint: 'Impressum',
      homeHref: '../index.html',
      igtHref: '../iron-grid-tactics.html',
      caHref: '../circuit-atlas.html',
      privacyHref: '../privacy.html#privacy-de',
      imprintHref: '../impressum.html'
    },
    fr: {
      title: 'Arcfield Alpha — Iron Grid Tactics et Circuit Atlas',
      description: 'Choisissez un jeu et inscrivez-vous au test Alpha Android de Iron Grid Tactics ou Circuit Atlas.',
      skipLink: 'Aller au contenu',
      brandLabel: 'Arcfield — Accueil',
      navLabel: 'Navigation principale',
      navSignup: 'S’inscrire ↓',
      languageLabel: 'Choisir la langue',
      headlineFirst: 'Deux jeux.',
      headlineSecond: 'Une inscription.',
      intro: 'Choisissez un jeu et saisissez le Gmail associé à Google Play.',
      gamesLabel: 'Les jeux',
      igtAlt: 'Iron Grid Tactics : champ de bataille tactique en 3D avec des chars et une rivière',
      igtType: 'Tactique 3D au tour par tour',
      igtDescription: 'Cinq champs de bataille, une campagne et un mode escarmouche libre. Jouable hors ligne.',
      caAlt: 'Circuit Atlas : circuit de course en 3D avec plusieurs voitures',
      caType: 'Gestion d’équipe de sport automobile',
      caDescription: 'Une saison de course avec courses 3D, stratégie des pneus et météo.',
      gameInfo: 'Découvrir le jeu',
      formTitle: 'Rejoindre l’Alpha',
      formIntro: 'Gratuit. Invitation par e-mail après validation.',
      formSubject: 'Arcfield Studio — Inscription Alpha',
      gameField: 'Quel jeu souhaitez-vous tester ?',
      gamePlaceholder: 'Choisir un jeu',
      emailField: 'Adresse Gmail Google Play',
      emailHint: 'Utilisez l’adresse liée à votre compte Google Play.',
      consentPrefix: 'J’accepte l’utilisation de mon e-mail et du jeu choisi pour les invitations Alpha. Voir la ',
      privacyLink: 'politique de confidentialité (en anglais)',
      consentSuffix: '.',
      consentHint: 'Vous pouvez retirer votre consentement par e-mail à tout moment. Les données seront supprimées au plus tard 30 jours après la fin du test.',
      submitButton: 'Envoyer mon inscription',
      playNote: 'Ce formulaire ne vous inscrit pas au test Google Play. Après réception de l’invitation, vous devez rejoindre le test dans Google Play.',
      footerPrivacy: 'Confidentialité',
      footerImprint: 'Mentions légales',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    },
    es: {
      title: 'Arcfield Alpha — Iron Grid Tactics y Circuit Atlas',
      description: 'Elige un juego y apúntate a la alpha cerrada para Android de Iron Grid Tactics o Circuit Atlas.',
      skipLink: 'Saltar al contenido',
      brandLabel: 'Arcfield — Inicio',
      navLabel: 'Navegación principal',
      navSignup: 'Inscribirme ↓',
      languageLabel: 'Elegir idioma',
      headlineFirst: 'Dos juegos.',
      headlineSecond: 'Una inscripción.',
      intro: 'Elige un juego y usa el Gmail vinculado a Google Play.',
      gamesLabel: 'Los juegos',
      igtAlt: 'Iron Grid Tactics: campo de batalla táctico 3D con tanques y un río',
      igtType: 'Estrategia 3D por turnos',
      igtDescription: 'Cinco campos de batalla, campaña y escaramuza libre. Se puede jugar sin conexión.',
      caAlt: 'Circuit Atlas: circuito de carreras 3D con varios coches',
      caType: 'Gestión de equipo de automovilismo',
      caDescription: 'Una temporada de carreras con pruebas 3D, estrategia de neumáticos y clima.',
      gameInfo: 'Descubrir el juego',
      formTitle: 'Únete a la alpha',
      formIntro: 'Gratis. Invitación por correo tras la aprobación.',
      formSubject: 'Arcfield Studio — Inscripción a la alpha cerrada',
      gameField: '¿Qué juego quieres probar?',
      gamePlaceholder: 'Elige un juego',
      emailField: 'Gmail de Google Play',
      emailHint: 'Usa la dirección vinculada a tu cuenta de Google Play.',
      consentPrefix: 'Acepto usar mi correo y el juego elegido para las invitaciones alpha. Consulta la ',
      privacyLink: 'política de privacidad (en inglés)',
      consentSuffix: '.',
      consentHint: 'Puedes retirar tu consentimiento por correo en cualquier momento. Los datos se eliminarán como máximo 30 días después de que termine la prueba.',
      submitButton: 'Enviar inscripción',
      playNote: 'Este formulario no te inscribe en la prueba de Google Play. Cuando recibas la invitación, tendrás que unirte a la prueba en Google Play.',
      footerPrivacy: 'Privacidad',
      footerImprint: 'Aviso legal',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    },
    hi: {
      title: 'Arcfield Alpha — Iron Grid Tactics और Circuit Atlas',
      description: 'Iron Grid Tactics या Circuit Atlas के Android Alpha टेस्ट के लिए गेम चुनें और साइन अप करें।',
      skipLink: 'मुख्य सामग्री पर जाएँ',
      brandLabel: 'Arcfield — होम',
      navLabel: 'मुख्य नेविगेशन',
      navSignup: 'साइन अप करें ↓',
      languageLabel: 'भाषा चुनें',
      headlineFirst: 'दो गेम।',
      headlineSecond: 'एक साइन-अप।',
      intro: 'गेम चुनें और Google Play से जुड़ा Gmail पता दर्ज करें।',
      gamesLabel: 'गेम',
      igtAlt: 'Iron Grid Tactics: टैंकों और नदी वाला 3D रणनीतिक युद्धक्षेत्र',
      igtType: 'टर्न-आधारित 3D रणनीति',
      igtDescription: 'पाँच युद्धक्षेत्र, अभियान और खुला स्किर्मिश। ऑफ़लाइन खेलें।',
      caAlt: 'Circuit Atlas: कई कारों वाला 3D रेस ट्रैक',
      caType: 'मोटरस्पोर्ट टीम मैनेजर',
      caDescription: '3D रेस, टायर रणनीति और मौसम के साथ पूरा रेसिंग सीज़न।',
      gameInfo: 'गेम की जानकारी',
      formTitle: 'Alpha में शामिल हों',
      formIntro: 'भागीदारी मुफ़्त। मंज़ूरी के बाद ईमेल से निमंत्रण।',
      formSubject: 'Arcfield Studio — Alpha साइन-अप',
      gameField: 'आप कौन-सा गेम टेस्ट करना चाहेंगे?',
      gamePlaceholder: 'गेम चुनें',
      emailField: 'Google Play Gmail पता',
      emailHint: 'अपने Google Play खाते से जुड़ा पता इस्तेमाल करें।',
      consentPrefix: 'मैं Alpha निमंत्रण के लिए ईमेल और चुने गए गेम के उपयोग से सहमत हूँ। पढ़ें ',
      privacyLink: 'अंग्रेज़ी गोपनीयता नीति',
      consentSuffix: ' में है।',
      consentHint: 'आप ईमेल से कभी भी सहमति वापस ले सकते हैं। टेस्ट समाप्त होने के 30 दिनों के भीतर डेटा हटा दिया जाएगा।',
      submitButton: 'साइन-अप भेजें',
      playNote: 'यह फ़ॉर्म आपको Google Play टेस्ट में शामिल नहीं करता। निमंत्रण मिलने के बाद Google Play में टेस्ट के लिए जुड़ें।',
      footerPrivacy: 'गोपनीयता',
      footerImprint: 'कानूनी जानकारी',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    },
    zh: {
      title: 'Arcfield Alpha — Iron Grid Tactics 与 Circuit Atlas',
      description: '选择游戏并报名参加 Iron Grid Tactics 或 Circuit Atlas 的 Android Alpha 测试。',
      skipLink: '跳转到正文',
      brandLabel: 'Arcfield — 首页',
      navLabel: '主导航',
      navSignup: '报名 ↓',
      languageLabel: '选择语言',
      headlineFirst: '两款游戏。',
      headlineSecond: '一次报名。',
      intro: '选择游戏并填写关联 Google Play 账号的 Gmail 地址。',
      gamesLabel: '游戏',
      igtAlt: 'Iron Grid Tactics：有坦克和河流的 3D 战术战场',
      igtType: '回合制 3D 战术',
      igtDescription: '五张战场地图、战役与自由遭遇战。支持离线游玩。',
      caAlt: 'Circuit Atlas：有多辆赛车的 3D 赛道',
      caType: '赛车团队管理游戏',
      caDescription: '完整赛季，包含 3D 比赛、轮胎策略和天气变化。',
      gameInfo: '了解游戏',
      formTitle: '报名参加 Alpha 测试',
      formIntro: '免费参加。通过审核后将收到邮件邀请。',
      formSubject: 'Arcfield Studio — Alpha 测试报名',
      gameField: '您想测试哪款游戏？',
      gamePlaceholder: '选择游戏',
      emailField: 'Google Play Gmail 地址',
      emailHint: '请使用与 Google Play 账号关联的地址。',
      consentPrefix: '我同意使用我的电子邮件和所选游戏信息发送 Alpha 测试邀请。请参阅',
      privacyLink: '英文隐私政策',
      consentSuffix: '。',
      consentHint: '您可随时通过电子邮件撤回同意。测试结束后最迟 30 天内删除数据。',
      submitButton: '提交报名',
      playNote: '提交此表单并不代表已加入 Google Play 测试。收到邀请后，您还需在 Google Play 中加入测试。',
      footerPrivacy: '隐私',
      footerImprint: '法律声明',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    },
    ja: {
      title: 'Arcfield Alpha — Iron Grid Tactics・Circuit Atlas',
      description: 'Iron Grid Tactics または Circuit Atlas の Android Alpha テストに参加登録できます。',
      skipLink: '本文へ移動',
      brandLabel: 'Arcfield — ホーム',
      navLabel: 'メインナビゲーション',
      navSignup: '参加登録 ↓',
      languageLabel: '言語を選択',
      headlineFirst: '2つのゲーム。',
      headlineSecond: '登録は1か所。',
      intro: 'ゲームを選び、Google Play に登録した Gmail アドレスを入力してください。',
      gamesLabel: 'ゲーム',
      igtAlt: 'Iron Grid Tactics：戦車と川のある3D戦術バトルフィールド',
      igtType: 'ターン制3Dタクティクス',
      igtDescription: '5つの戦場、キャンペーン、自由なスカーミッシュ。オフラインでプレイできます。',
      caAlt: 'Circuit Atlas：複数の車が走る3Dサーキット',
      caType: 'モータースポーツ・チーム運営',
      caDescription: '3Dレース、タイヤ戦略、天候を含むレーシングシーズン。',
      gameInfo: 'ゲームの詳細',
      formTitle: 'Alpha テストに参加する',
      formIntro: '参加無料。承認後に招待メールをお送りします。',
      formSubject: 'Arcfield Studio — Alpha テスト参加登録',
      gameField: 'テストしたいゲームを選んでください',
      gamePlaceholder: 'ゲームを選択',
      emailField: 'Google Play の Gmail アドレス',
      emailHint: 'Google Play アカウントに登録したアドレスを入力してください。',
      consentPrefix: 'Alpha テストの招待のためメールアドレスと選択したゲーム情報を利用することに同意します。詳細は',
      privacyLink: '英語のプライバシーポリシー',
      consentSuffix: 'をご確認ください。',
      consentHint: '同意はメールでいつでも撤回できます。テスト終了後、遅くとも30日以内にデータを削除します。',
      submitButton: '参加登録を送信',
      playNote: 'このフォームだけでは Google Play テストに参加できません。招待メールの受信後、Google Play でテストに参加してください。',
      footerPrivacy: 'プライバシー',
      footerImprint: '法的情報',
      homeHref: '../index-en.html',
      igtHref: '../iron-grid-tactics-en.html',
      caHref: '../circuit-atlas-en.html',
      privacyHref: '../privacy.html#privacy-en',
      imprintHref: '../impressum-en.html'
    }
  };

  var select = document.getElementById('alpha-language');
  if (!select) return;

  function applyLanguage(code, updateUrl) {
    var copy = messages[code] ? messages[code] : messages.en;
    document.documentElement.lang = code === 'zh' ? 'zh-Hans' : code;
    document.title = copy.title;
    select.value = code;

    var description = document.querySelector('meta[name="description"]');
    if (description) description.content = copy.description;

    document.querySelectorAll('[data-i18n]').forEach(function (element) {
      var key = element.getAttribute('data-i18n');
      if (copy[key] != null) element.textContent = copy[key];
    });
    document.querySelectorAll('[data-i18n-alt]').forEach(function (element) {
      var key = element.getAttribute('data-i18n-alt');
      if (copy[key] != null) element.alt = copy[key];
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (element) {
      var key = element.getAttribute('data-i18n-aria-label');
      if (copy[key] != null) element.setAttribute('aria-label', copy[key]);
    });
    document.querySelectorAll('[data-i18n-value]').forEach(function (element) {
      var key = element.getAttribute('data-i18n-value');
      if (copy[key] != null) element.value = copy[key];
    });
    document.querySelectorAll('[data-i18n-href]').forEach(function (element) {
      var key = element.getAttribute('data-i18n-href');
      if (copy[key] != null) element.href = copy[key];
    });

    try {
      localStorage.setItem('arcfield-alpha-language', code);
      if (code === 'de' || code === 'en') localStorage.setItem('arcfield-language', code);
    } catch (error) {
      // The selected language remains active for this page view.
    }

    document.dispatchEvent(new CustomEvent('arcfield:language-change', { detail: code }));

    if (updateUrl) {
      var params = new URLSearchParams(window.location.search);
      params.set('lang', code);
      window.history.replaceState(null, '', window.location.pathname + '?' + params.toString() + window.location.hash);
    }
  }

  var params = new URLSearchParams(window.location.search);
  var requested = params.get('lang');
  var stored = '';
  try {
    stored = localStorage.getItem('arcfield-alpha-language') || localStorage.getItem('arcfield-language') || localStorage.getItem('arcfield-beta-language') || '';
  } catch (error) {
    stored = '';
  }
  var initialLanguage = messages[requested] ? requested : (messages[stored] ? stored : 'en');

  select.addEventListener('change', function () {
    applyLanguage(select.value, true);
  });
  applyLanguage(initialLanguage, false);
})();
