# Les Enchères du Chaos

> Mise gros, bluffe bien, assume tes défis.

Party game multijoueur en ligne, de 2 à 16 joueurs, chacun sur son téléphone. Un simple lien suffit : ni installation, ni compte.
Un défi apparaît, toute la table surenchérit d'audace (« Je le fais en 40 secondes ! » « Moi en 35 ! »), et le plus audacieux doit s'exécuter. Le plus de points à la fin gagne.
Aucun achat, aucun argent, même virtuel.

**En ligne : https://encheres-du-chaos.zushky.workers.dev**

## Jouer

1. Ouvrir le site, **Créer une salle**, choisir le nombre de manches (4, 8, 12 ou 16), puis un pseudo et un avatar.
2. **Inviter** (lien, code à 5 caractères ou QR code).
3. Régler la partie : 4, 8, 12 ou 16 manches, catégories, « même pièce / en appel / sans se parler », cartes bonus, événements, défis maison.
4. **Lancer la partie**.

### Les surenchères d'audace

Pas d'argent dans le jeu : seulement des points. Tout le monde part avec 500 points.

- À chaque manche, chacun a **3 mises**, jamais plus, y compris à l'aveugle (où une mise permet de changer d'avis). Une mise monte de 1, 2 ou 3 crans (8 au maximum). Elles reviennent à la manche suivante.
- **Un cran = +25 % de points et un défi plus dur** : moins de temps (jusqu'à moitié moins), plus de taps, plus de cibles, une plus longue séquence…
- Le plus audacieux à la fin du chrono relève le défi. **Réussi** : il marque les points. **Raté** : il en perd la moitié, sans jamais descendre sous zéro.
- **On ne risque jamais plus que ses étoiles** : on peut viser au plus le double de son score (`viseMax`). Deux garde-fous pour que personne ne soit hors jeu : 500 points sont toujours permis, et le cran de départ est ouvert à tous.
- Les autres ne gagnent et ne perdent rien.
- **À la moitié de la partie, ça se corse** : plus aucun défi facile, de plus en plus de défis « Chaos », et les enchères démarrent au cran 1, puis 2, puis 3 (`departAt` dans `src/shared/audace.ts`, `poids` dans `src/server/engine/deck.ts`).

Tout se règle dans `src/shared/audace.ts`, et les points de base dans `DIFFICULTY` (`src/shared/config.ts`).

### Cartes, équipes, missions, selfies

- **Onze cartes bonus** : assurance, temps bonus, double ou rien, changement de programme, espion, blocage, vol, sabotage, miroir, moitié-moitié, pactole. Deux au départ, puis une toutes les trois manches.
- **Équipes** (2, 3 ou 4) : un seul score par équipe. Au dessin, on devine pour les siens.
- **Missions secrètes** : un objectif caché par joueur, révélé et payé juste avant le podium (`src/shared/missions.ts`).
- **Selfies** : la photo est recadrée et réduite sur le téléphone (176 × 176, environ 10 ko) avant l'envoi. Elle n'est visible que dans la salle, et effacée avec elle (12 h après la dernière activité) ou dès que le joueur la retire ou quitte.

### Les règles

Au premier « Je suis prêt », les règles défilent en cartes (`src/client/screens/Tutoriel.tsx`), adaptées aux réglages de la salle. Chaque appareil ne les voit qu'une fois ; augmenter `REGLES` dans `src/client/store.ts` les fait revoir à tout le monde après un vrai changement.

### Bon à savoir

- **Sur une télé ou un ordinateur** : ouvrir `/tv/CODE`. Facultatif, tout se joue aussi sans écran commun.
- **À distance** : certains défis se jouent à voix haute. Lancez un appel à côté (WhatsApp, FaceTime, Discord…), ou choisissez « Sans se parler » pour retirer ces défis.
- **Page actualisée, réseau perdu, téléphone verrouillé** : on retrouve sa place, ses points et ses cartes. Si tout le monde disparaît, la partie se fige et reprend au retour du premier joueur.
- **Retardataire** : il entre en cours de partie avec le score le plus bas de la table.

## Mettre en ligne

Le jeu a besoin d'un serveur qui garde des connexions ouvertes : GitHub Pages et Netlify ne conviennent pas. Deux hébergements sont prêts.

### Cloudflare Workers (conseillé)

Offre gratuite sans carte bancaire, pas de mise en veille, chaque salle garde son état dans son propre *Durable Object*.

**Depuis le tableau de bord, sans ligne de commande**

1. Créer un compte sur [dash.cloudflare.com](https://dash.cloudflare.com).
2. **Workers & Pages** → **Create** → **Import a repository**, puis autoriser GitHub et choisir ce dépôt.
3. Régler : nom du projet `encheres-du-chaos`, *Root directory* `encheres-du-chaos`, *Build command* `npm run build:client`, *Deploy command* `npx wrangler deploy`.
4. **Deploy**. L'adresse publique est `https://encheres-du-chaos.<votre-compte>.workers.dev`. Chaque envoi sur la branche choisie redéploie le jeu.

**Depuis un terminal**

```bash
npm ci
npx wrangler login     # ou : export CLOUDFLARE_API_TOKEN=…  (modèle « Edit Cloudflare Workers »)
npm run deploy
```

Depuis une session Claude Code (la clé y est ajoutée par le réseau), utiliser `npm run deploy:inline` : l'envoi habituel des fichiers y est refusé, ce script les embarque dans le Worker et range les sons dans un espace KV gratuit. Republier pendant une partie ne l'interrompt pas, sauf si `v` change dans `state.ts` : éviter alors les heures de jeu.

Les pages déjà ouvertes se mettent à jour seules : au salon dès qu'une nouvelle version est en ligne, et même en pleine partie si `PROTOCOLE` (`src/shared/protocol.ts`) a changé. L'augmenter à chaque changement de message ou de règle.

### Serveur Node (Render, Fly.io, Railway, VPS…)

Le `Dockerfile` suffit. Une seule instance (les salles vivent en mémoire), WebSocket autorisés, et un disque monté sur `/data` pour que les parties survivent à un redémarrage. Sur une offre gratuite qui s'endort, la première visite peut prendre environ une minute.

## Développer

Node 20 ou plus récent.

```bash
npm ci
npm run dev          # jeu sur http://localhost:5173, accessible aux téléphones du même Wi-Fi
npm run build        # construit le client et le serveur Node dans dist/
npm start            # lance le serveur Node construit (http://localhost:8787)
npm run cf:dev       # lance la version Cloudflare en local
npm run sons         # reconstruit les effets sonores (voir Ressources)
npm run typecheck
npm test             # moteur : règles, votes, pouvoirs, déconnexions, parties entières simulées
node tests/e2e/reseau.mjs                  # 16 joueurs simultanés (BASE=http://… pour viser un autre serveur)
npm run test:e2e                           # partie complète dans de vrais navigateurs (Playwright requis)
node tests/e2e/galerie.mjs captures        # une capture de chaque écran, en quatre tailles
```

Pour essayer seul avec plusieurs joueurs, utiliser des fenêtres de navigation privée : deux onglets du même navigateur partagent la même place.

| Variable (serveur Node) | Rôle | Défaut |
| --- | --- | --- |
| `PORT` | port d'écoute | `8787` |
| `DATA_DIR` | sauvegarde des salles | `data/rooms` |
| `CLIENT_DIR` | fichiers du client | `dist/client` |
| `CADENCE` | raccourcit les animations pendant les tests (ex. `0.5`) | `1` |

## Architecture

```
src/shared/          règles chiffrées (config.ts), types des messages (protocol.ts), défis (challenges/)
src/server/engine/   le moteur : une classe Room pure, sans réseau ni horloge
src/server/node.ts   hébergement Node + ws, sauvegarde en fichiers JSON
src/server/worker.ts hébergement Cloudflare, une salle = un Durable Object
src/client/          React : écrans, mini-jeux, dessins SVG, son synthétisé
```

Le serveur est la seule source de vérité. Les téléphones n'envoient que des intentions (« je monte au cran 3 », « je touche la cible 12 ») ; le moteur vérifie, applique dans l'ordre d'arrivée, puis renvoie à chacun sa propre vue. Les choix à l'aveugle, les votes, les défis mystères et les bonnes réponses ne quittent jamais le serveur avant l'heure. Les chronomètres sont calés sur l'horloge du serveur.

Deux limites assumées : le temps de réflexe est mesuré par le téléphone (seule façon de ne pas pénaliser une connexion lente), puis borné par le serveur ; et le vote du public repose sur la bonne foi de vos amis.

### Ajouter des défis

Une ligne dans `src/shared/challenges/`, avec un identifiant neuf :

```ts
defi('culture-11', 'culture', 2, 'Titre', 'Ce qu’on lit avant d’enchérir.', quiz(2,
  qcm('Question ?', 'Bonne réponse', 'Mauvaise', 'Mauvaise', 'Mauvaise'), /* … */)),
defi('humour-15', 'humour', 1, 'Titre', 'Résumé.', oral('Consigne complète.'), { seconds: 45 }),
```

Autres types : `text`, `estimate`, `order`, `game`, `drawGuess`, `drawFree`, `consensus`, `duelGame`, `duelOral` (voir `src/shared/challenge.ts`). Récompenses, durées et difficulté des mini-jeux se règlent dans `src/shared/config.ts`.

### Ajouter une carte bonus

Sa fiche dans `POWERS` (`src/shared/config.ts`), son effet dans `src/server/engine/powers.ts`, son dessin dans `src/client/art/Icone.tsx`, sa condition d'affichage dans `jouable` (`src/client/screens/Partie.tsx`).

## Ressources

- Logo et icône : fournis par l'auteur du projet.
- Personnages et icônes : créés pour ce jeu.
- Musique : « Boogie Party », Kevin MacLeod ([incompetech.com](https://incompetech.com)), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr), raccourcie et réencodée. Le crédit affiché dans le jeu est obligatoire.
- Effets sonores : [Mixkit](https://mixkit.co/license/#sfxFree), utilisables dans un jeu mais pas redistribuables avec le code source. Ils ne sont donc pas dans le dépôt : `npm run sons` (ffmpeg requis) les télécharge et les assemble. Sans eux, le jeu utilise ses sons synthétisés.
- Polices : [Titan One](https://fonts.google.com/specimen/Titan+One) et [Rubik](https://fonts.google.com/specimen/Rubik), licence SIL Open Font.
