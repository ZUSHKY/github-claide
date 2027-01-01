# Poids Chiche

L'appli « Menu minceur à deux », rebaptisée Poids Chiche. En ligne sur https://poids-chiche.zushky.workers.dev (Worker « poids-chiche »).


Petite appli web (PWA) pour deux : le menu de la semaine, les courses partagées et le suivi des pesées.

- **Aujourd'hui** : le repas du moment (midi avant 15 h, le soir ensuite), le suivant, la collation de 10 h et les repères du plan.
- **Semaine** : les semaines A et B, qui alternent toutes seules à partir du lundi de départ, avec une fiche par recette (portions des deux personnes, étapes, calories).
- **Courses** : la liste de la semaine à cocher, avec le total et le « reste à acheter ». Les coches sont partagées entre les téléphones du foyer, et repartent à zéro chaque semaine. Il y a aussi le placard de départ.
- **Scanner** (dans Courses) : on vise le code-barres d'un article, l'appli le reconnaît grâce à Open Food Facts, le coche dans la liste et compare ses calories au plan (alerte si, par exemple, le bœuf haché est à 15 % au lieu de 5 %). Si elle hésite, elle propose 2 ou 3 articles. Le foyer retient ensuite chaque produit, donc le même code se coche tout seul la fois suivante, sur les deux téléphones. La jauge de progression et le « Liste complète ! » font le côté jeu.
- **Suivi** : les pesées de chacun, un seul graphique à deux courbes (en kg, en kg perdus ou en % perdu), la tendance sur 3 pesées, un objectif facultatif et le rythme sur 4 semaines.

Les recettes, les listes et les textes du plan sont dans `public/data.js`, repris mot pour mot de la page « Menu minceur à deux ».

## Comment ça marche

- Pas de compte. À la première ouverture, on crée un foyer avec un **code secret** (8 caractères au moins). Le téléphone en calcule l'empreinte SHA-256, et c'est elle qui désigne le foyer sur le serveur. Sans le code, pas d'accès.
- Un foyer = un Durable Object Cloudflare avec son propre stockage durable. Chaque changement est appliqué côté serveur, un par un, donc rien ne s'écrase si vous cochez en même temps.
- Sans réseau, l'appli reste utilisable : les changements attendent dans le téléphone et partent au retour de la connexion. Les téléphones se resynchronisent toutes les 15 s et à chaque retour dans l'appli.
- Aucune donnée personnelle (poids, prénoms) n'est dans le code : on les saisit dans l'appli. Réglages → « Télécharger une copie » donne une sauvegarde en JSON.

## Commandes

```bash
npm install
npm run dev          # http://localhost:8787
npm test             # test sur deux « téléphones », avec npm run dev lancé (Playwright requis)
node tests/scan-e2e.mjs       # test du scanner avec une caméra simulée (Playwright, ffmpeg, Pillow)
node tests/reconnaissance.mjs # règles de reconnaissance des produits (Node seul)
node tests/contrastes.mjs     # audit WCAG AA de tous les textes, en clair et en sombre (avec npm run dev lancé)
npm run deploy:inline  # mise en ligne depuis une session Claude Code
npm run icones -- logo.png   # nettoie le logo (couleurs exactes de la charte) et génère toutes les icônes (Pillow, numpy)
```

Dans une session Claude Code, Playwright est installé à part : lancer les tests avec `NODE_PATH=/opt/node-tools/node_modules`.

Le scanner utilise [ZXing](https://github.com/zxing-js/library) (`public/vendor/zxing.min.js`, licence Apache 2.0 dans `public/vendor/ZXING-LICENSE.txt`) et les fiches d'[Open Food Facts](https://world.openfoodfacts.org), lues par le serveur (`/api/produit/<code>`). Les règles qui relient un produit à un article de la liste, avec les calories prévues par le plan, sont en haut de `public/scan.js`.

## Direction artistique « Chiche Studio »

Graphisme suisse : cobalt `#244CFF`, corail `#FF694D` (et `#E04A2F` derrière du texte blanc, pour le contraste en plein soleil), blanc `#F7F7F7`, noir `#171717`, gris `#E3E5EB`. Titres en Space Grotesk, textes en Inter, hébergées dans `public/fonts/` (licence OFL). Toute la charte est dans les variables en haut de `public/app.css`. Mode sombre (maquette officielle) : fond `#171717`, cartes `#222326`, texte `#F7F7F7` / `#A9ABB3`, bleu `#244CFF` pour les aplats et `#5B78FF` pour les lignes et textes bleus. Pour le niveau AA, le corail derrière du texte blanc est `#D33F25` (4,7:1) et le corail en texte sur fond clair `#C2391F`. Réglages → Apparence : Clair, Sombre ou Automatique, gardé sur le téléphone.

Photos des plats : `python3 scripts/photo.py image.png A-0` recadre en 4:3, réduit à 1000 × 750 et range la photo dans `public/photos/recette-A-0.webp` (semaine A, plat n° 0 dans l'ordre de `data.js`). Tant qu'une photo manque, la carte affiche le pois chiche.

Mascotte : `python3 scripts/mascotte.py image.png salut` recale ses couleurs sur la charte et l'enregistre dans `public/mascotte/mascotte-<pose>.webp` (fond transparent, 512 px). 4 poses : `salut` (écran de bienvenue, carte « plan qui démarre »), `weekend` (carte « week-end libre »), `balance` (graphique vide du Suivi) et `bravo` (« Liste complète ! » du scanner). Jamais sur un aplat bleu : ses bras bleus y disparaissent.
