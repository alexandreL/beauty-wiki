/* API WebExtension : Firefox expose `browser`, Chrome expose `chrome`. */
var BWApi = (typeof browser !== 'undefined' && browser && browser.storage) ? browser
  : (typeof chrome !== 'undefined' && chrome && chrome.storage ? chrome : null);

var BWLib = (function () {
  'use strict';

  var DEFAULTS = { theme: 'auto', width: 980, size: 'm' };
  var THEMES = ['auto', 'light', 'dark'];
  var WIDTHS = [680, 800, 980, 1200];
  var SIZES = ['s', 'm', 'l'];
  var MAIN_PAGES = ['accueil', 'main page', 'wikipédia:accueil principal'];

  function normalizeSettings(raw) {
    var out = { theme: DEFAULTS.theme, width: DEFAULTS.width, size: DEFAULTS.size };
    if (!raw || typeof raw !== 'object') return out;

    if (THEMES.indexOf(raw.theme) !== -1) out.theme = raw.theme;

    var width = Number(raw.width);
    if (WIDTHS.indexOf(width) !== -1) out.width = width;

    if (SIZES.indexOf(raw.size) !== -1) out.size = raw.size;

    return out;
  }

  function pageKind(urlString) {
    var url;
    try {
      url = new URL(urlString);
    } catch (e) {
      return 'other';
    }

    var host = url.hostname.toLowerCase();
    if (host !== 'wikipedia.org' && !/\.wikipedia\.org$/.test(host)) return 'other';

    var params = url.searchParams;
    if (params.get('diff') !== null && params.get('diff') !== '') return 'diff';

    var action = (params.get('action') || '').toLowerCase();
    if (action === 'edit' || action === 'submit') return 'edit';
    if (action === 'history') return 'history';
    if (params.get('search') !== null) return 'search';

    var title = '';
    var wikiMatch = /^\/wiki\/(.+)$/.exec(url.pathname);
    if (wikiMatch) {
      try {
        title = decodeURIComponent(wikiMatch[1]).replace(/_/g, ' ');
      } catch (e) {
        title = wikiMatch[1].replace(/_/g, ' ');
      }
    } else if (/^\/w\/index\.php$/.test(url.pathname)) {
      title = (params.get('title') || '').replace(/_/g, ' ');
    } else {
      return 'other';
    }

    var lower = title.toLowerCase();
    if (/^(special|spécial):/.test(lower)) return 'special';
    if (/^(discussion|talk):/.test(lower)) return 'talk';
    if (MAIN_PAGES.indexOf(lower) !== -1) return 'main';

    return 'article';
  }

  // Wikipédia ne génère que des largeurs de vignettes normalisées : demander
  // 1200 px renvoie une erreur 400. On arrondit à la taille valide supérieure.
  var THUMB_WIDTHS = [250, 330, 500, 960, 1280, 1920];

  function upscaleThumbUrl(url, targetWidth) {
    if (typeof url !== 'string') return url;
    try {
      var parsed = new URL(url);
      if (parsed.pathname.indexOf('/thumb/') === -1) return url;
      var match = /^(.*\/thumb\/.*\/)(\d+)px-([^/]+)$/.exec(parsed.pathname);
      if (!match) return url;
      var width = Number(match[2]);
      if (width >= targetWidth) return url;

      var target = THUMB_WIDTHS[THUMB_WIDTHS.length - 1];
      for (var i = 0; i < THUMB_WIDTHS.length; i++) {
        if (THUMB_WIDTHS[i] >= targetWidth) {
          target = THUMB_WIDTHS[i];
          break;
        }
      }

      parsed.pathname = match[1] + target + 'px-' + match[3];
      return parsed.href;
    } catch (e) {
      return url;
    }
  }

  function applySettings(root, settings) {
    var normalized = normalizeSettings(settings);
    root.setAttribute('data-bw', '');
    root.setAttribute('data-bw-theme', normalized.theme);
    root.setAttribute('data-bw-width', String(normalized.width));
    root.setAttribute('data-bw-size', normalized.size);
  }

  var ICON_HINT = /(^|[-_ ])(icon|flag|logo|symbol|seal|coat|arms)([-_ ]|$)/i;

  function imageWidth(img) {
    var declared = Number(img.getAttribute('width')) || 0;
    var natural = img.naturalWidth || 0;
    return Math.max(declared, natural);
  }

  function isUnusableSource(img, src) {
    if (!src || /\.svg(\?|$)/i.test(src)) return true;
    if (/^https?:\/\/maps\.wikimedia\.org\//i.test(src)) return true;
    if (/map|kartographer/i.test(src)) return true;
    if (img.closest('.mw-indicators, .mw-kartographer, .mapframe')) return true;
    var alt = img.getAttribute('alt') || '';
    if (/carte|map/i.test(alt)) return true;
    return false;
  }

  function isUsableImage(img) {
    var src = img.getAttribute('src') || '';
    if (isUnusableSource(img, src)) return false;

    // Les infobox servent des vignettes de 220 à 330 px : au-dessous de 150,
    // il s'agit de drapeaux, de blasons ou de pictogrammes.
    var width = imageWidth(img);
    if (width && width < 150) return false;

    var context = ((img.className || '') + ' ' + ((img.parentElement && img.parentElement.className) || ''));
    if (ICON_HINT.test(context)) return false;
    return true;
  }

  function isPortrait(img) {
    var width = Number(img.getAttribute('width')) || img.naturalWidth || 0;
    var height = Number(img.getAttribute('height')) || img.naturalHeight || 0;
    return !!(width && height && width / height < 0.95);
  }

  function thumbWidth(url) {
    var match = /\/(\d+)px-[^/?#]+(?:[?#]|$)/.exec(url);
    return match ? Number(match[1]) : 0;
  }

  // Le `srcset` de Wikipédia contient des tailles réellement générées par le
  // serveur : c'est la source la plus fiable pour une grande couverture.
  function coverSource(img, pageUrl) {
    var raw = [];
    var src = img.getAttribute('src');
    if (src) raw.push(src);
    var srcset = img.getAttribute('srcset') || '';
    var parts = srcset.split(',');
    for (var i = 0; i < parts.length; i++) {
      var candidate = parts[i].trim().split(/\s+/)[0];
      if (candidate) raw.push(candidate);
    }

    var seen = {};
    var largest = '';
    var largestWidth = -1;
    var preferred = '';
    var preferredWidth = Infinity;

    for (var j = 0; j < raw.length; j++) {
      var absolute;
      try {
        absolute = new URL(raw[j], pageUrl || img.baseURI).href;
      } catch (e) {
        continue;
      }
      if (seen[absolute]) continue;
      seen[absolute] = true;

      var width = thumbWidth(absolute);
      if (!width) {
        if (!largest) {
          largest = absolute;
          largestWidth = 0;
        }
        continue;
      }
      if (width > largestWidth) {
        largest = absolute;
        largestWidth = width;
      }
      if (width >= 960 && width < preferredWidth) {
        preferred = absolute;
        preferredWidth = width;
      }
    }

    if (preferred) return preferred;
    if (!largest) return '';

    // Pas de srcset (pages anciennes) : on remonte à une vignette normalisée.
    var largestW = thumbWidth(largest);
    if (largestW && largestW < 960) return upscaleThumbUrl(largest, 1280);
    return largest;
  }

  // La couverture est l'image principale de l'article : la première de
  // l'infobox, sinon la première illustration du texte. Prendre « la plus
  // grande » ferait remonter une image de galerie sans rapport avec le sujet.
  function pickCoverImage(doc, pageUrl) {
    var groups = [
      '#mw-content-text .infobox img',
      '#mw-content-text figure img, #mw-content-text .thumbinner img'
    ];

    for (var g = 0; g < groups.length; g++) {
      var images = doc.querySelectorAll(groups[g]);
      for (var i = 0; i < images.length; i++) {
        var img = images[i];
        if (!isUsableImage(img)) continue;
        if (g > 0 && img.closest('.gallery, .navbox, table')) continue;
        var src = coverSource(img, pageUrl || doc.baseURI);
        if (!src) continue;
        var link = img.closest('a[href]');
        return {
          src: src,
          fallback: img.src,
          alt: img.getAttribute('alt') || '',
          href: link ? link.href : '',
          portrait: isPortrait(img)
        };
      }
    }

    return null;
  }

  // Coordonnées du sujet, lues dans l'en-tête ou l'infobox uniquement : une
  // carte plus bas dans l'article ne situe pas forcément le sujet.
  function pickCoordinates(doc) {
    var scopes = doc.querySelectorAll('#coordinates, .mw-indicators, .infobox');
    for (var i = 0; i < scopes.length; i++) {
      var link = scopes[i].querySelector('a.mw-kartographer-maplink[data-lat][data-lon]');
      var lat;
      var lon;
      if (link) {
        lat = Number(link.getAttribute('data-lat'));
        lon = Number(link.getAttribute('data-lon'));
      } else {
        var geo = scopes[i].querySelector('.geo');
        var parts = geo ? geo.textContent.split(/[;,]/) : [];
        if (parts.length !== 2) continue;
        lat = parseFloat(parts[0]);
        lon = parseFloat(parts[1]);
        link = geo.closest('a[href]');
      }
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      return { lat: lat, lon: lon, href: link ? link.href : '' };
    }
    return null;
  }

  return {
    normalizeSettings: normalizeSettings,
    pageKind: pageKind,
    upscaleThumbUrl: upscaleThumbUrl,
    applySettings: applySettings,
    pickCoverImage: pickCoverImage,
    pickCoordinates: pickCoordinates
  };
})();

if (typeof module !== 'undefined') module.exports = BWLib;
