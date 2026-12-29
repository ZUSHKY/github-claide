# WHERIZ — prototype web

La navigation des longs trajets entre proches : itinéraire, **plein intelligent** et **convoi** en direct.
C'est un prototype pour tester l'idée dans Safari, avant l'app iPhone.

En ligne : https://wheriz.zushky.workers.dev

## Ce qu'il fait
- **Itinéraire** : recherche d'adresses et de lieux, raccourcis Maison et Travail, le plus rapide ou le moins cher, arrêt en route.
- **Coût du trajet** : péage estimé (moyenne au kilomètre calée sur les tarifs publiés en 2026, à 7 % près sur les grands axes) et carburant au prix moyen du jour.
- **Suis-moi** : un lien pour que les proches suivent la voiture et l'heure d'arrivée en direct, sans rien installer. Le lien ne permet que de regarder ; la position part au démarrage et s'efface à l'arrivée (`suivi.ts`, `meneur.ts`, `spectateur.ts`).
- **Partage des frais**, seulement si l'option discrète « Trajet en groupe » est activée : péage, carburant et parking divisés entre les personnes à bord, conducteur compris, avec un message prêt à envoyer.
- **Compteur d'économies** : pleins confirmés et péages évités, comptés seulement après un vrai trajet, gardés sur le téléphone (`frais.ts`).
- **Partage d'un trajet** : tout tient dans le lien, rien n'est enregistré. Le lien ne contient jamais la position de départ, sauf si elle a été choisie à la main.
- **Guidage** : voies à suivre, limitation de vitesse et alerte (quand OpenStreetMap les connaît), voix, recalcul, écran gardé allumé.
- **Conduite sans destination** : vitesse, limitation et alerte sur l'accueil dès qu'on roule ; la carte suit et l'écran reste allumé.
- **Plein intelligent** : prix officiels sur la route ou autour de soi, vrai détour calculé, coût du plein détour compris, limite d'autonomie.
- **Convoi** (12 voitures au plus) : lien, QR code ou code, positions en direct, voitures de couleur rangées dans l'ordre de la route avec leurs écarts (`cortege.ts`), pause commune, messages en un geste, six signalements.
- **Carte souvenir** : à l'arrivée, une image 9:16 à partager avec une photo, le tracé vraiment parcouru et les kilomètres. Tout est fabriqué sur le téléphone ; seule la ville apparaît, jamais l'adresse. Cadre officiel : `public/marque/souvenir.webp`.
- **Pause votée** : dans un convoi, trois arrêts réels proposés selon le moment et les besoins (restauration, toilettes, espace bébé), un vote de deux minutes, et l'arrêt gagnant s'ajoute aux trajets (`pauses.ts`). Seules les aires avec station-service sont connues.
- **Apparence** : jour, nuit, ou automatique selon la hauteur du soleil.
- **Simulation** : rejoue un trajet sans bouger (×1 à ×60), convoi compris.

## Système de design
Tout est dans `src/client/design` : un fichier par famille (couleurs, typographies, espacements, rayons, ombres, dégradés, mouvements) et un par thème (`clair.css`, `sombre.css`). Les écrans n'utilisent que les rôles (`--surface`, `--action`, `--texte`…), la carte lit les mêmes (`--carte-*`, dessin dans `fond.ts`).
Trois signatures : le chemin de perles du logo (aperçu du trajet), le tube framboise de la mascotte (`.tube`, une seule fois par écran, autour de l'élément principal) et les pictogrammes pleins en deux tons (`gros()` dans `icones.ts`). En conduite, trait plein et textes sobres : la lecture d'abord.
Voitures officielles en huit couleurs dans `public/marque` : `voiture-N` vue du dessus (carte, convoi), `arriere-N` vue de derrière (conduite, la carte tourne avec elle).
Les composants communs sont dans `composants.ts`. La mascotte y a huit humeurs et sept dessins : pour ajouter une expression ou une tenue, déposer l'image dans `public/marque` et changer une ligne de `HUMEURS`.
Logo, mascotte et icône officiels : `public/marque` et `public/icone-*.png`.

## Ce qu'il ne fait pas encore
- Pas de guidage écran éteint : Safari coupe le GPS. Il faudra l'app iPhone.
- Pas de trafic en direct ni de zones de danger.
- Les signalements restent dans le convoi : pas encore de communauté ouverte, de compte ni de récompenses.
- Pas de carte hors ligne.

## Vie privée
Les positions du convoi restent en mémoire, jamais sur disque ni dans un journal. Quitter le convoi efface la sienne tout de suite ; une voiture hors ligne est effacée au bout de dix minutes. Toute personne qui a le lien peut entrer dans le convoi.
Le départ, l'arrivée et les recherches sont envoyés aux services ci-dessous. En roulant sans destination, les dernières positions (une centaine de mètres) partent aussi vers Valhalla à chaque changement de route, pour connaître la limitation ; les lieux récents et les réglages restent sur le téléphone.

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
