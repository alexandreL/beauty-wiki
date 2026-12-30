<p align="center"><img src="icons/icon-128.png" width="96" alt=""></p>

# Beauty Wiki

[![Firefox Add-ons](https://img.shields.io/amo/v/beauty-wiki?label=Firefox%20Add-ons&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/beauty-wiki/)
[![CI](https://github.com/alexandreL/beauty-wiki/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandreL/beauty-wiki/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/github/license/alexandreL/beauty-wiki)](LICENSE)

Extension Firefox qui redessine les pages Wikipédia pour la lecture, sans compte,
sans IA et sans redirection. Sur ordinateur comme sur téléphone.

**[➜ Installer depuis addons.mozilla.org](https://addons.mozilla.org/firefox/addon/beauty-wiki/)**

*English: a Firefox extension that restyles Wikipedia for comfortable reading, on desktop and Android. No account, no AI, no tracking.*

| Thème clair | Thème sombre |
|---|---|
| ![Article Lyon, thème clair](docs/screenshots/1-bureau-clair.jpg) | ![Article Kyoto, thème sombre](docs/screenshots/2-bureau-sombre.jpg) |

<p align="center">
  <img src="docs/screenshots/4-mobile-clair.jpg" width="260" alt="Vue mobile, thème clair">
  <img src="docs/screenshots/5-mobile-sombre.jpg" width="260" alt="Vue mobile, thème sombre">
</p>

<sub>Captures : textes Wikipédia sous CC BY-SA, images Wikimedia Commons, cartes © contributeurs OpenStreetMap.</sub>

## Objectif

Appliquer localement une mise en page de lecture moderne (couverture, sommaire
latéral, encadrés repliables, thème sombre) directement sur `*.wikipedia.org`, à la volée.

Deux peaux sont prises en charge :

- **Vector 2022** (bureau) : recherche centrée, onglets, couverture (image et carte pour
  les lieux), sommaire latéral qui suit la lecture, colonne réglable.
- **Minerva** (mobile, celui que Firefox sur Android reçoit réellement) : couverture
  sous le titre, carte « Faits en bref » repliable à la place de l'infobox,
  sommaire en feuille coulissante, texte aéré et images pleine largeur.

## Installation

### Depuis le store (recommandé)

Ouvrir la [page Beauty Wiki sur addons.mozilla.org](https://addons.mozilla.org/firefox/addon/beauty-wiki/)
puis « Ajouter à Firefox », sur ordinateur comme sur Android.

### Firefox (temporaire, pour développer)

1. Ouvrir Firefox → `about:debugging#/runtime/this-firefox`
2. « Charger un module complémentaire temporaire… »
3. Choisir `dist/firefox/manifest.json` (ou `manifest.json` à la racine).

L'extension reste active jusqu'au redémarrage de Firefox.

### Firefox pour Android

L'extension cible le skin mobile de Wikipédia, donc Firefox sur Android est une
cible principale (version 142 minimum). Le rendu mobile est vérifié sur le DOM
Minerva réel (Playwright, profil iPhone) et sur un fixture Minerva pour les tests.

### Chrome / Edge

Chrome Android n'accepte pas les extensions ; la version Chrome vise le bureau et
les fenêtres étroites.

1. Ouvrir `chrome://extensions` et activer le mode développeur.
2. « Charger l'extension non empaquetée ».
3. Choisir le dossier `dist/chrome/`.

### Paquets

```bash
npm run build           # Firefox + Chrome dans artifacts/
npm run build:firefox
npm run build:chrome
```

## Réglages

Le bouton dans l'en-tête cycle **auto (suit le réglage du système) → clair → sombre** ;
le choix est mémorisé. Le popup de la barre d'outils propose :

- **Thème** : auto (suit l'OS), clair, sombre.
- **Largeur** : 680, 800, 980 (défaut), 1200 px.
- **Taille du texte** : S, M (défaut), L.

Sur mobile, le bouton de thème prend place dans la barre Minerva, à côté de la
recherche. Les préférences sont stockées dans `storage.local`. Aucune donnée ne part vers un
tiers ; sur ordinateur, la carte des lieux est chargée depuis `maps.wikimedia.org`.

## Vue bureau

- La couverture reprend l'image principale. Un lieu affiche sa carte à côté. Un portrait
  sans carte n'a pas de couverture : recadré en bandeau, il serait illisible.
- L'infobox, les encadrés de série et les tableaux sont des cartes repliées.
- Chaque section se replie ; la recherche du navigateur et les ancres la rouvrent.
- Sous 1200 px environ, le sommaire se réduit à une icône et se déploie au survol ;
  sous 1024 px il devient un tiroir.
- L'en-tête s'efface à la descente et revient dès que l'on remonte.

## Vue mobile

- La couverture suit le titre.
- L'infobox devient une carte **Faits en bref** repliée, qui affiche les premières
  rubriques (Pays, Région…) et se déplie au toucher.
- Les sections ne sont pas des accordéons : l'article se lit d'un seul tenant.
- Un bouton **Sommaire** apparaît après le premier défilement et ouvre une feuille
  avec la hiérarchie complète ; il s'efface à la descente pour ne pas masquer le texte.
- Les tableaux larges défilent horizontalement, les images et légendes ne débordent
  jamais, et les fonds colorés des TemplateStyles sont neutralisés.

## Limites connues

- Le layout magazine s'applique aux articles (espace de noms principal) et à la page
  d'accueil. `Special:`, historique, diff, édition et discussions ne reçoivent que les
  couleurs et la typographie.
- Vector 2022 et Minerva sont les cibles ; les autres skins ne sont pas supportés.
- En thème sombre, les couleurs codées en dur par les TemplateStyles de Wikipédia
  peuvent rester claires. Les surfaces principales (infobox, tableaux, notes,
  galeries) sont couvertes, et le mode nuit natif de Minerva est activé en même temps
  que le thème sombre.
- Le rendu Firefox n'est pas exécuté dans la CI ; la suite Playwright tourne dans
  Chromium avec le DOM Minerva réel et des fixtures.

## Polices

Nunito Sans (texte) et Golos Text (titres) sont embarquées sous licence SIL Open Font
License 1.1 (`fonts/OFL-NunitoSans.txt`, `fonts/OFL-GolosText.txt`).

## Tests

```bash
npm install
npm test        # unitaires + intégration navigateur (Playwright)
npm run lint    # web-ext lint (manifest Firefox)
npm run build   # zips Firefox + Chrome dans artifacts/
```

En CI, les tests tournent avec Chromium (`BW_CHANNEL=chromium`). `extension.test.js`
charge l'extension réelle et demande le Chromium de Playwright
(`npx playwright install chromium`, ou `BW_CHROMIUM=/chemin`) ; sinon il est ignoré.

## Licence

Code sous MIT. Les contenus Wikipédia restent sous CC BY-SA.
