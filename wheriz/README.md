# WHERIZ — prototype web

La navigation des longs trajets entre proches : itinéraire, **plein intelligent** et **convoi** en direct.
C'est un prototype pour tester l'idée dans Safari, avant l'app iPhone.

## Ce qu'il fait
- **Itinéraire** : recherche d'adresses et de lieux, le plus rapide ou sans péage, arrêt en route.
- **Guidage** : panneau aux couleurs des routes françaises, voix, vitesse, recalcul si on sort de la route, écran gardé allumé.
- **Plein intelligent** : prix officiels des stations à 3 km de la route, vrai détour calculé pour les meilleures, coût du plein détour compris, limite d'autonomie.
- **Convoi** (12 voitures au plus) : lien, QR code ou code, positions en direct, qui est devant, pause commune, messages en un geste, signalements (danger, bouchon, travaux).
- **Simulation** : rejoue un trajet sans bouger (×1 à ×60), convoi compris.

## Ce qu'il ne fait pas encore
- Pas de guidage écran éteint : Safari coupe le GPS. Il faudra l'app iPhone.
- Pas de trafic en direct, pas de limite de vitesse, pas de zones de danger.
- Pas de carte hors ligne.

## Vie privée
Les positions du convoi restent en mémoire, jamais sur disque ni dans un journal. Quitter le convoi efface la sienne tout de suite ; une voiture hors ligne est effacée au bout de dix minutes. Toute personne qui a le lien peut entrer dans le convoi.
Le départ, l'arrivée et les recherches sont envoyés aux services ci-dessous ; les lieux récents et les réglages restent sur le téléphone.

## Services utilisés (sans clé)
| Service | Rôle | À savoir |
| --- | --- | --- |
| OpenFreeMap / OpenStreetMap | fond de carte | |
| Valhalla (FOSSGIS) | itinéraires et détours | serveur public partagé : une demande par seconde, pas pour une app grand public |
| Géoplateforme (IGN) | adresses et lieux | France |
| data.economie.gouv.fr | prix des carburants | flux instantané officiel |

## Lancer
```sh
npm install
npm run dev          # page sur http://localhost:5173, serveur du convoi sur 8787
npm run typecheck && npm test
npm run test:e2e     # deux téléphones simulés, faux services
npm run cf:dev       # la version Cloudflare, en local
npm run deploy       # mise en ligne (deploy:inline depuis une session Claude Code)
```

`src/client` : la page. `src/server/convoi.ts` : la logique du convoi, commune à `worker.ts` (Cloudflare) et `node.ts`. `src/shared/protocole.ts` : les messages échangés.
