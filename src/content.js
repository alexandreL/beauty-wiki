var BW = (function () {
  'use strict';

  var started = false;
  var DEFAULT_SETTINGS = { theme: 'auto', width: 980, size: 'm' };

  var LABELS = {
    fr: 'Sommaire',
    en: 'Contents',
    de: 'Inhaltsverzeichnis',
    es: 'Índice',
    it: 'Indice',
    pt: 'Conteúdo',
    nl: 'Inhoud',
    pl: 'Spis treści',
    ru: 'Содержание',
    ar: 'المحتويات',
    he: 'תוכן העניינים',
    ja: '目次',
    zh: '目录'
  };

  var TEXTS = {
    fr: {
      article: 'Article', dictionary: 'Dictionnaire', quotes: 'Citations', map: 'Carte',
      facts: 'Faits en bref', series: 'Série', more: 'Davantage d’informations', share: 'Copier le lien',
      copied: 'Lien copié', collapse: 'Replier la section', expand: 'Déplier la section'
    },
    en: {
      article: 'Article', dictionary: 'Dictionary', quotes: 'Quotes', map: 'Map',
      facts: 'Quick facts', series: 'Series', more: 'More information', share: 'Copy link',
      copied: 'Link copied', collapse: 'Collapse section', expand: 'Expand section'
    }
  };

  function t(key) {
    return (TEXTS[lang()] || TEXTS.en)[key];
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // Une feuille de style injectée résout ses url() relatives sur la page sous
  // Chrome (wikipedia.org/fonts/… → 404). On passe donc par l'URL de l'extension.
  var LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0300-0304, U+2000-206F, U+20AC, U+2122, U+2212';
  var LATIN_EXT = 'U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+1E00-1EFF, U+20A0-20AB, U+20AD-20BF';
  var CYRILLIC = 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116';
  var FONTS = [
    ['BW Text', 'nunito-sans-latin-wght-normal', 'normal', LATIN],
    ['BW Text', 'nunito-sans-latin-wght-italic', 'italic', LATIN],
    ['BW Text', 'nunito-sans-latin-ext-wght-normal', 'normal', LATIN_EXT],
    ['BW Text', 'nunito-sans-latin-ext-wght-italic', 'italic', LATIN_EXT],
    ['BW Text', 'nunito-sans-cyrillic-wght-normal', 'normal', CYRILLIC],
    ['BW Text', 'nunito-sans-cyrillic-wght-italic', 'italic', CYRILLIC],
    ['BW Display', 'golos-text-latin-wght-normal', 'normal', LATIN],
    ['BW Display', 'golos-text-latin-ext-wght-normal', 'normal', LATIN_EXT],
    ['BW Display', 'golos-text-cyrillic-wght-normal', 'normal', CYRILLIC]
  ];

  function installFonts() {
    if (!BWApi || !BWApi.runtime || !BWApi.runtime.getURL || document.querySelector('.bw-fonts')) return;
    var style = el('style', 'bw-fonts');
    style.textContent = FONTS.map(function (font) {
      var weights = font[0] === 'BW Text' ? '200 1000' : '400 900';
      return "@font-face{font-family:'" + font[0] + "';font-style:" + font[2] + ';font-weight:' + weights +
        ";font-display:swap;src:url('" + BWApi.runtime.getURL('fonts/' + font[1] + '.woff2') +
        "') format('woff2');unicode-range:" + font[3] + '}';
    }).join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function lang() {
    return (document.documentElement.lang || 'en').split('-')[0];
  }

  function init() {
    if (started) return;
    started = true;

    try {
      var root = document.documentElement;
      var kind = BWLib.pageKind(location.href);
      if (kind === 'other') return;

      // Activation synchrone : les couleurs et la grille s'appliquent dès document_start.
      BWLib.applySettings(root, DEFAULT_SETTINGS);
      setKind(kind);
      run(installFonts);
      syncNativeTheme();
      loadSettings();

      if (document.body) {
        enhance(refineKind(kind));
      } else {
        document.addEventListener('DOMContentLoaded', function () {
          enhance(refineKind(kind));
        }, { once: true });
      }
    } catch (e) {
      console.warn('[Beauty Wiki]', e);
    }
  }

  function setKind(kind) {
    var layout = kind === 'article' || kind === 'main' ? 'article' : 'tokens';
    document.documentElement.setAttribute('data-bw-kind', layout);
    return layout;
  }

  // `mw.config` n'est pas visible depuis le monde isolé d'une extension : les
  // classes de <body> portent la même information.
  function refineKind(kind) {
    if (kind !== 'article' || !document.body) return kind;
    var classes = document.body.className;
    var ns = /(?:^|\s)ns-(-?\d+)(?:\s|$)/.exec(classes);
    var action = /(?:^|\s)action-(\w+)/.exec(classes);

    if (/(?:^|\s)(?:page-Main_Page|mw-mainpage)(?:\s|$)/.test(classes)) kind = 'main';
    else if (action && action[1] !== 'view') kind = action[1];
    else if (ns && Number(ns[1]) !== 0) kind = 'namespace';

    setKind(kind);
    return kind;
  }

  function enhance(kind) {
    if (!document.body) return;

    // Le skin est porté par <body> sur Wikipédia. Vector 2022 (bureau) et
    // Minerva (mobile, celui que reçoit Firefox sur téléphone) sont supportés.
    var skin = detectSkin();
    if (!skin) {
      document.documentElement.removeAttribute('data-bw');
      document.documentElement.removeAttribute('data-bw-kind');
      document.documentElement.removeAttribute('data-bw-skin');
      return;
    }

    document.documentElement.setAttribute('data-bw-skin', skin);

    if (kind === 'article' || kind === 'main') {
      document.body.classList.add('bw-article');
      run(installSkipLink);
      if (kind === 'article') run(installCover);
      run(installFigures);
      run(installTables);
      if (skin === 'minerva') {
        run(installSourceLine);
        run(installFactsCard);
        run(installMobileToc);
      } else {
        run(installSearchBar);
        if (kind === 'article') {
          run(installTabs);
          run(installMeta);
        }
        run(installFactsCard);
        run(installSections);
        if (kind === 'article') run(installToc);
        run(installHeaderReveal);
      }
      run(installThemeToggle);
    } else {
      document.body.classList.add('bw-tokens-only');
      run(installThemeToggle);
    }
  }

  function detectSkin() {
    if (!document.body) return null;
    if (document.body.classList.contains('skin-minerva')) return 'minerva';
    if (document.body.classList.contains('skin-vector-2022')) return 'vector';
    return null;
  }

  function syncNativeTheme() {
    var root = document.documentElement;
    var dark = effectiveTheme() === 'dark';
    root.classList.toggle('skin-theme-clientpref-night', dark);
    root.classList.toggle('skin-theme-clientpref-day', !dark);
  }

  function run(fn) {
    try {
      fn();
    } catch (e) {
      console.warn('[Beauty Wiki]', e);
    }
  }

  function loadSettings() {
    if (!BWApi || !BWApi.storage || !BWApi.storage.local) return;

    BWApi.storage.local.get('beautyWiki')
      .then(function (stored) {
        if (stored && stored.beautyWiki) BWLib.applySettings(document.documentElement, stored.beautyWiki);
        syncNativeTheme();
        paintThemeToggle(document.querySelector('.bw-theme-toggle'));
      })
      .catch(function () {});

    if (BWApi.storage.onChanged && BWApi.storage.onChanged.addListener) {
      BWApi.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local' || !changes || !changes.beautyWiki) return;
        BWLib.applySettings(document.documentElement, changes.beautyWiki.newValue);
        syncNativeTheme();
        paintThemeToggle(document.querySelector('.bw-theme-toggle'));
      });
    }
  }

  function installSkipLink() {
    if (document.querySelector('.bw-skip')) return;

    var link = document.createElement('a');
    link.className = 'bw-skip';
    link.href = '#mw-content-text';
    link.textContent = lang() === 'fr' ? 'Aller au contenu' : 'Skip to content';
    document.body.prepend(link);
  }

  function articleParser() {
    return document.querySelector('#mw-content-text > .mw-parser-output') ||
      document.querySelector('#mw-content-text .mw-parser-output');
  }

  function installCover() {
    if (document.querySelector('figure.bw-cover')) return;

    var parser = articleParser();
    if (!parser) return;

    var pick = BWLib.pickCoverImage(document, location.href);
    var coords = BWLib.pickCoordinates(document);
    if (!pick) return;

    var figure = el('figure', 'bw-cover');
    if (pick.portrait) figure.classList.add('bw-cover--portrait');
    figure.appendChild(coverPane(pick.src, pick.fallback, pick.alt, pick.href));

    // Un sujet géolocalisé affiche sa carte à côté de l'image. Sans carte, un
    // portrait n'est montré que sur mobile : recadré en bandeau il serait illisible.
    var wide = window.matchMedia('(min-width: 768px)').matches;
    if (coords && wide) {
      var zoom = 9;
      var src = 'https://maps.wikimedia.org/img/osm-intl,' + zoom + ',' + coords.lat + ',' + coords.lon +
        ',900x560@2x.png?lang=' + encodeURIComponent(lang());
      var pane = coverPane(src, '', t('map'), coords.href);
      pane.classList.add('bw-cover__pane--map');
      pane.querySelector('img').addEventListener('error', function () {
        pane.remove();
        figure.classList.remove('bw-cover--map');
      });
      figure.classList.add('bw-cover--map');
      figure.appendChild(pane);
    }

    parser.prepend(figure);
  }

  function coverPane(src, fallback, alt, href) {
    var pane = el(href ? 'a' : 'span', 'bw-cover__pane');
    if (href) pane.href = href;

    var img = el('img', 'bw-cover-img');
    img.alt = alt;
    img.decoding = 'async';
    if (fallback && fallback !== src) {
      img.addEventListener('error', function () { img.src = fallback; }, { once: true });
    }
    img.src = src;
    pane.appendChild(img);
    return pane;
  }

  // Les vignettes sont élargies au tiers de la colonne : on demande une source
  // assez grande pour qu'elles restent nettes.
  function installFigures() {
    var images = document.querySelectorAll(
      '#mw-content-text figure[typeof~="mw:File/Thumb"] img, #mw-content-text figure[typeof~="mw:File/Frame"] img'
    );
    for (var i = 0; i < images.length; i++) {
      var img = images[i];
      var width = Number(img.getAttribute('width')) || 0;
      if (width < 100 || img.closest('table, .gallery, .mw-kartographer-container')) continue;
      img.closest('figure').classList.add('bw-figure');
      var sources = (img.getAttribute('srcset') || '').split(',');
      var largest = sources[sources.length - 1].trim().split(/\s+/)[0];
      if (!largest) continue;
      img.loading = 'lazy';
      img.removeAttribute('srcset');
      img.src = largest;
    }
  }

  function installTables() {
    var tables = document.querySelectorAll('#mw-content-text table');
    for (var i = 0; i < tables.length; i++) {
      var table = tables[i];
      if (table.dataset.bwWrapped === '1') continue;
      if (table.closest('.infobox, .navbox, .ambox, .metadata')) continue;
      if (table.parentElement.closest('table')) continue;

      // Encadré de série : même carte flottante que l'infobox.
      if (table.classList.contains('sidebar')) {
        var heading = table.querySelector('.sidebar-title-with-pretitle, .sidebar-title, th');
        var side = collapsibleCard('bw-sidebar', t('series'), linkLabel(heading));
        table.parentNode.insertBefore(side.details, table);
        side.body.appendChild(table);
        table.dataset.bwWrapped = '1';
        continue;
      }
      // Un petit tableau flottant sort du flux : l'envelopper créerait un vide.
      if (!table.classList.contains('wikitable') && getComputedStyle(table).float !== 'none') continue;

      var wrapper = el('div', 'bw-table-scroll');
      table.parentNode.insertBefore(wrapper, table);
      table.dataset.bwWrapped = '1';

      if (table.classList.contains('wikitable') && table.rows.length > 1) {
        var card = collapsibleCard('bw-table-card', t('more'), tableHint(table));
        wrapper.parentNode.insertBefore(card.details, wrapper);
        card.body.appendChild(wrapper);
      }
      wrapper.appendChild(table);
    }
  }

  function linkLabel(node) {
    var links = node ? node.querySelectorAll('a') : [];
    for (var i = 0; i < links.length; i++) {
      if (links[i].textContent.trim()) return links[i].textContent.trim();
    }
    return node ? node.textContent.trim() : '';
  }

  function tableHint(table) {
    var caption = table.caption && table.caption.textContent.trim().replace(/\s+/g, ' ');
    if (caption) return caption;
    return headerHint(table.querySelectorAll('th'));
  }

  function collapsibleCard(className, label, hint) {
    var details = el('details', 'bw-card ' + className);
    var summary = el('summary');
    var chevron = el('span', 'bw-card__chevron');
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(el('span', 'bw-card__label', label), el('span', 'bw-card__hint', hint), chevron);
    var body = el('div', 'bw-card__body');
    details.append(summary, body);
    return { details: details, body: body };
  }

  function installSourceLine() {
    if (document.querySelector('.bw-source')) return;
    var heading = document.querySelector('.page-heading');
    if (!heading) return;

    var text = {
      fr: 'De Wikipédia, l’encyclopédie libre',
      en: 'From Wikipedia, the free encyclopedia'
    }[lang()];
    if (!text) return;

    var line = document.createElement('p');
    line.className = 'bw-source';
    line.textContent = text;
    heading.appendChild(line);
  }

  function installFactsCard() {
    var infobox = document.querySelector('#mw-content-text .infobox');
    if (!infobox || infobox.closest('.bw-facts')) return;

    var card = collapsibleCard('bw-facts', t('facts'), headerHint(infobox.querySelectorAll('tr > th')));
    infobox.parentNode.insertBefore(card.details, infobox);
    card.body.appendChild(infobox);

    // La carte se place après le premier paragraphe, que l'on lit d'abord.
    var lead = leadParagraph(card.details.parentNode);
    if (lead) lead.after(card.details);
  }

  function leadParagraph(scope) {
    var children = scope.children;
    for (var i = 0; i < children.length; i++) {
      if (children[i].tagName === 'P' && children[i].textContent.trim().length > 40) return children[i];
    }
    return null;
  }

  // Aperçu des deux premières rubriques (« Pays, Région… »).
  function headerHint(cells) {
    var values = [];
    for (var i = 0; i < cells.length && values.length < 3; i++) {
      if (cells[i].colSpan > 1) continue;
      var text = (cells[i].textContent || '').trim().replace(/\s+/g, ' ').replace(/\s*\[[^\]]*\]/g, '').replace(/\s*:$/, '');
      if (!text || text.length > 26 || values.indexOf(text) !== -1) continue;
      values.push(text);
    }
    return values.slice(0, 2).join(', ') + (values.length > 2 ? '…' : '');
  }

  function installSearchBar() {
    var header = document.querySelector('.vector-header');
    var search = document.getElementById('p-search');
    if (!header || !search || document.querySelector('.bw-searchbar')) return;

    var bar = el('div', 'bw-searchbar');
    var end = header.querySelector('.vector-header-end');
    header.insertBefore(bar, end && end.parentNode === header ? end : null);
    bar.appendChild(search);
    var languages = document.getElementById('p-lang-btn');
    if (languages) bar.appendChild(languages);
  }

  function pageTitle() {
    var heading = document.getElementById('firstHeading');
    return heading ? heading.textContent.trim() : '';
  }

  function installTabs() {
    var body = document.querySelector('.mw-body');
    var title = pageTitle();
    if (!body || !title || document.querySelector('.bw-tabs')) return;

    // Special:Search?go= ouvre la page si elle existe, la recherche sinon.
    var project = function (name) {
      return 'https://' + location.hostname.split('.')[0] + '.' + name + '.org/wiki/Special:Search?go=Go&search=' + encodeURIComponent(title);
    };
    var tabs = [['article', ''], ['dictionary', project('wiktionary')], ['quotes', project('wikiquote')]];
    var coords = BWLib.pickCoordinates(document);
    if (coords && coords.href) tabs.push(['map', coords.href]);

    var nav = el('nav', 'bw-tabs');
    tabs.forEach(function (tab) {
      var item = el(tab[1] ? 'a' : 'span', 'bw-tab bw-tab--' + tab[0], t(tab[0]));
      if (tab[1]) item.href = tab[1];
      else item.setAttribute('aria-current', 'page');
      nav.appendChild(item);
    });
    body.prepend(nav);
  }

  function installMeta() {
    var heading = document.getElementById('firstHeading');
    if (!heading || document.querySelector('.bw-meta')) return;

    var meta = el('div', 'bw-meta');
    var text = el('div', 'bw-meta__text');
    var description = document.querySelector('#mw-content-text .shortdescription');
    if (description && description.textContent.trim()) {
      var line = description.textContent.trim();
      text.appendChild(el('p', 'bw-description', line.charAt(0).toUpperCase() + line.slice(1)));
    }
    // #siteSub porte la mention traduite dans chaque langue.
    var source = document.getElementById('siteSub');
    if (source && source.textContent.trim()) text.appendChild(el('p', 'bw-source', source.textContent.trim()));

    var share = el('button', 'bw-share');
    share.type = 'button';
    share.title = t('share');
    share.setAttribute('aria-label', t('share'));
    share.addEventListener('click', function () {
      navigator.clipboard.writeText(location.href).then(function () {
        share.classList.add('bw-share--done');
        share.setAttribute('aria-label', t('copied'));
        setTimeout(function () {
          share.classList.remove('bw-share--done');
          share.setAttribute('aria-label', t('share'));
        }, 1600);
      }).catch(function () {});
    });

    meta.append(text, share);
    (heading.closest('.mw-body-header') || heading).after(meta);
  }

  // Sections de premier niveau repliables. `until-found` laisse la recherche du
  // navigateur et les ancres rouvrir une section repliée.
  function installSections() {
    var parser = articleParser();
    if (!parser || parser.querySelector('.bw-section-toggle')) return;

    var headings = parser.querySelectorAll('.mw-heading2');
    for (var i = 0; i < headings.length; i++) makeCollapsible(headings[i], i);
  }

  function makeCollapsible(heading, index) {
    if (heading.closest('table, .navbox, .bw-card')) return;

    var body = el('div', 'bw-section-body');
    body.id = 'bw-section-' + index;
    var next = heading.nextSibling;
    while (next && !(next.nodeType === 1 && (next.matches('.mw-heading2') || next.querySelector(':scope > .mw-heading2')))) {
      var following = next.nextSibling;
      body.appendChild(next);
      next = following;
    }
    heading.after(body);

    var toggle = el('button', 'bw-section-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', body.id);

    var paint = function (open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? t('collapse') : t('expand'));
    };
    paint(true);

    toggle.addEventListener('click', function () {
      var open = body.hasAttribute('hidden');
      if (open) body.removeAttribute('hidden');
      else body.setAttribute('hidden', 'until-found');
      paint(open);
    });
    body.addEventListener('beforematch', function () { paint(true); });
    heading.prepend(toggle);
  }

  // L'en-tête quitte l'écran à la descente et revient dès que l'on remonte.
  function installHeaderReveal() {
    var lastY = window.scrollY || 0;
    window.addEventListener('scroll', function () {
      var y = window.scrollY || 0;
      if (Math.abs(y - lastY) < 6) return;
      document.documentElement.classList.toggle('bw-header-revealed', y < lastY && y > 90);
      lastY = y;
    }, { passive: true });
  }

  function installMobileToc() {
    if (document.querySelector('.bw-toc-sheet')) return;

    var toc = document.getElementById('toc');
    if (!toc) return;

    var veil = document.createElement('div');
    veil.className = 'bw-toc-veil';

    var sheet = document.createElement('aside');
    sheet.className = 'bw-toc-sheet';
    sheet.id = 'bw-toc-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'bw-toc-sheet-title');

    var head = document.createElement('div');
    head.className = 'bw-toc-sheet__head';

    var title = document.createElement('span');
    title.className = 'bw-toc-sheet__title';
    title.id = 'bw-toc-sheet-title';
    title.textContent = tocLabel();

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'bw-toc-close';
    close.textContent = '×';
    close.setAttribute('aria-label', lang() === 'fr' ? 'Fermer le sommaire' : 'Close contents');

    var body = document.createElement('div');
    body.className = 'bw-toc-sheet__body';
    body.appendChild(toc);

    head.append(title, close);
    sheet.append(head, body);

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'bw-toc-toggle';
    toggle.setAttribute('aria-controls', 'bw-toc-sheet');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = tocLabel();

    function isOpen() {
      return document.documentElement.classList.contains('bw-toc-open');
    }

    function setOpen(open) {
      document.documentElement.classList.toggle('bw-toc-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      sheet.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.style.overflow = open ? 'hidden' : '';

      if (open) {
        sheet.removeAttribute('inert');
        close.focus({ preventScroll: true });
      } else {
        sheet.setAttribute('inert', '');
        toggle.classList.remove('bw-toc-toggle--hidden');
        toggle.focus({ preventScroll: true });
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(!isOpen());
    });

    veil.addEventListener('click', function () {
      setOpen(false);
    });

    close.addEventListener('click', function () {
      setOpen(false);
    });

    body.addEventListener('click', function (event) {
      var link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (link) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) setOpen(false);
    });

    sheet.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('inert', '');
    document.body.append(veil, sheet, toggle);

    watchTocScroll(toggle, isOpen);
  }

  // Le bouton flottant s'efface à la descente et revient à la remontée,
  // pour ne jamais masquer le texte pendant la lecture.
  function watchTocScroll(toggle, isOpen) {
    var lastY = window.scrollY || 0;
    var ticking = false;
    var minerva = document.documentElement.getAttribute('data-bw-skin') === 'minerva';

    // Sur Minerva le bouton n'apparaît qu'après un premier défilement ; sur
    // Vector il reste visible en haut de page, puis s'efface à la descente.
    if (minerva) toggle.classList.add('bw-toc-toggle--hidden');

    function update() {
      ticking = false;
      var y = window.scrollY || 0;
      var scrolledDown = y > lastY && y > 320;
      var tooHigh = minerva && y < 320;
      toggle.classList.toggle('bw-toc-toggle--hidden', !isOpen() && (tooHigh || scrolledDown));
      lastY = y;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
  }


  function currentTheme() {
    return document.documentElement.getAttribute('data-bw-theme') || 'auto';
  }

  function effectiveTheme() {
    var theme = currentTheme();
    if (theme !== 'auto') return theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function currentSettings(theme) {
    return {
      theme: theme || currentTheme(),
      width: Number(document.documentElement.getAttribute('data-bw-width')) || 980,
      size: document.documentElement.getAttribute('data-bw-size') || 'm'
    };
  }

  function paintThemeToggle(toggle) {
    if (!toggle) return;
    var theme = currentTheme();
    var french = lang() === 'fr';
    var dark = effectiveTheme() === 'dark';

    toggle.classList.toggle('bw-theme-toggle--auto', theme === 'auto');
    toggle.classList.toggle('bw-theme-toggle--dark', theme === 'dark');
    toggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    toggle.setAttribute('data-bw-state', theme);

    var labels = {
      auto: french ? 'Thème automatique, suit le système' : 'Automatic theme, follows the system',
      light: french ? 'Thème clair' : 'Light theme',
      dark: french ? 'Thème sombre' : 'Dark theme'
    };
    toggle.setAttribute('aria-label', labels[theme] || labels.auto);
    toggle.setAttribute('title', labels[theme] || labels.auto);
    toggle.setAttribute('aria-live', 'polite');
    if (theme === 'auto') toggle.setAttribute('data-bw-effective', dark ? 'dark' : 'light');
    else toggle.removeAttribute('data-bw-effective');
  }

  function installThemeToggle() {
    var minerva = document.body.classList.contains('skin-minerva');
    var host = minerva ? document.querySelector('.minerva-header')
      : (document.querySelector('.vector-header-end') || document.querySelector('.vector-header'));
    if (!host || document.querySelector('.bw-theme-toggle')) return;

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'bw-theme-toggle';
    paintThemeToggle(toggle);

    toggle.addEventListener('click', function () {
      var order = ['auto', 'light', 'dark'];
      var next = order[(order.indexOf(currentTheme()) + 1) % order.length];
      var settings = currentSettings(next);
      BWLib.applySettings(document.documentElement, settings);
      syncNativeTheme();
      paintThemeToggle(toggle);
      if (BWApi && BWApi.storage && BWApi.storage.local) {
        BWApi.storage.local.set({ beautyWiki: settings }).catch(function () {});
      }
    });

    var media = window.matchMedia('(prefers-color-scheme: dark)');
    var repaint = function () {
      syncNativeTheme();
      paintThemeToggle(toggle);
    };
    if (media.addEventListener) media.addEventListener('change', repaint);

    if (minerva) {
      var userNav = host.querySelector('.minerva-user-navigation');
      if (userNav) host.insertBefore(toggle, userNav);
      else host.appendChild(toggle);
    } else {
      host.appendChild(toggle);
    }
  }

  function tocLabel() {
    return LABELS[lang()] || LABELS.en;
  }

  // Le sommaire est construit depuis les titres : celui de Vector change de
  // conteneur selon la largeur de fenêtre et les préférences du lecteur.
  function installToc() {
    var container = document.querySelector('.mw-page-container-inner');
    var parser = articleParser();
    if (!container || !parser || document.querySelector('.bw-toc-col')) return;

    var headings = [].filter.call(parser.querySelectorAll('h2[id], h3[id]'), function (heading) {
      return !heading.closest('table, .navbox, .bw-card, .toc');
    });
    if (!headings.length) return;

    var column = el('div', 'bw-toc-col');
    column.id = 'bw-toc';
    var nav = el('nav', 'bw-toc');
    nav.setAttribute('aria-label', tocLabel());

    var top = el('a', 'bw-toc__top', pageTitle() || tocLabel());
    top.href = '#';
    var list = el('ul', 'bw-toc__list');
    var links = [];
    var group = null;

    headings.forEach(function (heading) {
      var item = el('li');
      var link = el('a', '', headingText(heading));
      link.href = '#' + encodeURIComponent(heading.id);
      item.appendChild(link);
      if (heading.tagName === 'H2' || !group) {
        group = item;
        list.appendChild(item);
      } else {
        var sub = group.querySelector('ul') || group.appendChild(el('ul'));
        sub.appendChild(item);
      }
      links.push({ heading: heading, link: link, group: group });
    });

    nav.append(top, list);
    column.appendChild(nav);
    container.prepend(column);

    watchActiveSection(links, nav);
    installTocDrawer(column);
  }

  function headingText(heading) {
    var copy = heading.cloneNode(true);
    copy.querySelectorAll('.mw-editsection, .reference, style, button').forEach(function (node) { node.remove(); });
    return copy.textContent.trim().replace(/\s+/g, ' ');
  }

  function watchActiveSection(links, nav) {
    var active = null;
    var ticking = false;

    function update() {
      ticking = false;
      var current = null;
      for (var i = 0; i < links.length; i++) {
        var rect = links[i].heading.getBoundingClientRect();
        if (!rect.height) continue;
        if (rect.top > 140) break;
        current = links[i];
      }
      if (current === active) return;
      if (active) {
        active.link.removeAttribute('aria-current');
        active.group.classList.remove('bw-toc--active');
      }
      active = current;
      if (!active) return;
      active.link.setAttribute('aria-current', 'true');
      active.group.classList.add('bw-toc--active');

      var top = active.link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
      if (top < 40 || top > nav.clientHeight - 40) nav.scrollTop += top - nav.clientHeight / 2;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  function installTocDrawer(drawer) {
    var toggle = el('button', 'bw-toc-toggle', tocLabel());
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', drawer.id);
    toggle.setAttribute('aria-expanded', 'false');

    var veil = el('div', 'bw-toc-veil');

    var mq = window.matchMedia('(max-width: 1023px)');

    function isOpen() {
      return document.documentElement.classList.contains('bw-toc-open');
    }

    function syncClosedState() {
      if (mq.matches) {
        drawer.setAttribute('inert', '');
        drawer.setAttribute('aria-hidden', 'true');
      } else {
        drawer.removeAttribute('inert');
        drawer.removeAttribute('aria-hidden');
      }
    }

    function setOpen(open) {
      document.documentElement.classList.toggle('bw-toc-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open && mq.matches ? 'hidden' : '';

      if (mq.matches) {
        if (open) {
          drawer.removeAttribute('inert');
          drawer.removeAttribute('aria-hidden');
          var first = drawer.querySelector('a, button');
          if (first) first.focus({ preventScroll: true });
        } else {
          syncClosedState();
          toggle.classList.remove('bw-toc-toggle--hidden');
          toggle.focus({ preventScroll: true });
        }
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(!isOpen());
    });

    veil.addEventListener('click', function () {
      setOpen(false);
    });

    drawer.addEventListener('click', function (event) {
      if (mq.matches && event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) setOpen(false);
    });

    mq.addEventListener('change', function () {
      if (isOpen()) setOpen(false);
      syncClosedState();
    });

    // Même contexte d'empilement que le tiroir, sinon le voile le recouvre.
    drawer.parentNode.append(veil, toggle);
    syncClosedState();
    watchTocScroll(toggle, isOpen);
  }

  return { init: init, _paintThemeToggle: paintThemeToggle };
})();

if (typeof module !== 'undefined') module.exports = BW;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', BW.init, { once: true });
  BW.init();
} else {
  BW.init();
}
