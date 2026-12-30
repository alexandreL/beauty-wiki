# Dépôt sur le Chrome Web Store

Compte développeur requis (frais d'inscription uniques) : https://chrome.google.com/webstore/devconsole

## Fichiers

- Paquet : `artifacts/beauty-wiki-chrome-0.3.1.zip` (`npm run build:chrome`)
- Icône : `icons/icon-128.png`
- Captures 1280×800 : `docs/screenshots/1-bureau-clair.jpg`, `2-bureau-sombre.jpg`, `3-bureau-lecture.jpg`
- Petite vignette promotionnelle : `docs/store/chrome-tile-440x280.jpg`

## Fiche

- Résumé et description : reprendre `docs/store/amo.md` (FR et EN), sans la partie « Sur Android » : Chrome Android n'accepte pas les extensions.
- Catégorie : accessibilité ou outils (à choisir dans la liste)
- Page d'accueil : https://github.com/alexandreL/beauty-wiki
- Assistance : https://github.com/alexandreL/beauty-wiki/issues

## Onglet « Confidentialité »

- Objectif unique : *Restyle Wikipedia pages for comfortable reading.*
- Permission `storage` : *Saves the reader's theme, column width and text size preferences locally.*
- Accès `*://*.wikipedia.org/*` : *Applies the reading layout to Wikipedia pages. No data is read for any other purpose or sent to the developer.*
- Code distant : non.
- Collecte de données : aucune.
