# Poids Chiche

L'appli « Menu minceur à deux », rebaptisée Poids Chiche. En ligne sur https://poids-chiche.zushky.workers.dev (Worker « poids-chiche »).


Petite appli web (PWA) pour deux : le menu de la semaine, les courses partagées et le suivi des pesées.

- **Aujourd'hui** : le repas du moment (midi avant 15 h, le soir ensuite), le suivant, la collation de 10 h et les repères du plan.
- **Semaine** : les semaines A et B, qui alternent toutes seules à partir du lundi de départ, avec une fiche par recette (portions des deux personnes, étapes, calories).
- **Courses** : la liste de la semaine à cocher, avec le total et le « reste à acheter ». Les coches sont partagées entre les téléphones du foyer, et repartent à zéro chaque semaine. Il y a aussi le placard de départ.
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
npm run deploy:inline  # mise en ligne depuis une session Claude Code
npm run icones       # redessine les icônes (Playwright requis)
```

Dans une session Claude Code, Playwright est installé à part : lancer le test et les icônes avec `NODE_PATH=/opt/node-tools/node_modules`.
