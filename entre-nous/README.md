# Ça reste entre nous

> Des potes, des votes et beaucoup trop de dossiers.

**En ligne : https://entre-nous.zushky.workers.dev**

Jeu de soirée à votes secrets, de 3 à 16 joueurs réunis dans la même pièce, chacun sur son téléphone. Un lien ou un QR code suffit : ni compte, ni installation, ni télé obligatoire. Pour adultes.

À tour de rôle, quelqu'un choisit une carte et lit la question à voix haute. Tout le monde vote en secret, puis tous les écrans dévoilent le podium en même temps. La première place prend **une** gorgée de ce qu'elle veut (eau et softs bienvenus, chacun peut passer), et a 20 secondes pour se défendre.

## Commandes

Node 20 ou plus récent. Toutes les commandes se lancent dans le dossier `entre-nous/`.

```bash
npm ci               # installe
npm run dev          # développement : http://localhost:5173
npm run build        # construit le client et le serveur Node dans dist/
npm start            # lance le jeu construit : http://localhost:8787
npm run typecheck    # vérifie les types
npm test             # règles du jeu : tirages, verdicts, secret, reconnexions (rapide)
npm run test:e2e     # vraies parties dans des navigateurs séparés (Playwright doit être installé sur la machine)
```

### Essayer avec de vrais téléphones, sur le même Wi-Fi

1. `npm run build` puis `npm start`. La console affiche l'adresse réseau de la machine, par exemple `http://192.168.1.20:8787`.
2. Créer la partie sur l'ordinateur ou un téléphone. Même ouvert sur `localhost`, le jeu met l'adresse réseau de la machine dans le QR code et les liens.
3. Les autres scannent. Si rien ne s'ouvre, vérifier que le pare-feu autorise le port et que le Wi-Fi n'isole pas les appareils (réseaux « invités »).

Sans HTTPS, l'écran peut se mettre en veille pendant la partie et le partage natif est indisponible : la copie du lien prend le relais. Pour jouer seul avec plusieurs joueurs, utiliser des fenêtres privées ou des navigateurs différents : deux onglets du même navigateur partagent la même place.

## Configuration

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | adresse mise dans les invitations, ex. `https://jeu.exemple.fr` | celle ouverte par le visiteur |
| `PORT` | port d'écoute (Node) | `8787` |
| `PROXYS` | nombre de proxys placés devant le jeu (Node), pour compter les codes erronés par visiteur | `1` |
| `CLIENT_DIR` | fichiers du client (Node) | `dist/client` |
| `CADENCE` | tests seulement : raccourcit les animations, ex. `0.3` | `1` |

## Mettre en ligne

Le jeu garde des connexions ouvertes : GitHub Pages et Netlify ne conviennent pas. Deux hébergements sont prêts, avec le même moteur et le même client. Ne lancer qu'**une seule instance** de la version Node.

### Cloudflare Workers (conseillé)

Offre gratuite, HTTPS compris, pas de mise en veille. Chaque salon vit dans son propre *Durable Object*.

```bash
npm ci
npx wrangler login       # ou : export CLOUDFLARE_API_TOKEN=…  (modèle « Edit Cloudflare Workers »)
npm run deploy
```

La commande affiche l'adresse publique, `https://entre-nous.<compte>.workers.dev`. Avec un domaine à soi, renseigner `PUBLIC_BASE_URL` dans `vars` de `wrangler.jsonc`. Depuis une session Claude Code, utiliser `npm run deploy:inline` : l'envoi habituel des fichiers y est refusé par le réseau.

`npm run cf:dev` lance cette version en local.

### Serveur Node (Render, Railway, Fly.io, VPS…)

Le `Dockerfile` suffit. Sur Render : *New* → *Web Service* → ce dépôt, *Root Directory* `entre-nous`, *Runtime* Docker, une instance, *Health Check Path* `/healthz`, puis `PUBLIC_BASE_URL` avec l'adresse obtenue. Sur un VPS, placer un proxy HTTPS qui transmet les WebSocket (Caddy le fait tout seul : `jeu.exemple.fr { reverse_proxy localhost:8787 }`).

**Les salons sont en mémoire : un redémarrage ou une mise à jour du serveur Node les efface tous**, et les téléphones affichent « Dossier introuvable ». Ne rien publier pendant la soirée, et éviter les offres gratuites qui s'endorment. Sur Cloudflare, l'état survit aux mises à jour.

### Après la mise en ligne

Ouvrir l'adresse en 4G, créer un salon, scanner le QR avec deux autres téléphones, jouer une question entière. Ensuite seulement, envoyer le lien au groupe.

## Fonctionnement

```
src/shared/            réglages (config.ts), messages (protocol.ts), rangs (classement.ts)
src/server/questions.json   les 100 questions officielles, jamais envoyées d'avance aux téléphones
src/server/moteur/     pioche.ts (tirage), salon.ts (phases, votes, vues), palmares.ts (prix)
src/server/node.ts     hébergement Node
src/server/worker.ts   hébergement Cloudflare
src/client/            React : écrans, podium, images 3D, bruitages synthétisés
tests/                 unitaires et parties en navigateurs
```

- **Le serveur décide de tout** : horloge, pioche, droits, dépouillement. Chaque action porte l'identifiant du tour, donc un double clic ou un message en retard n'a aucun effet.
- **Secret du vote** : chaque téléphone reçoit sa propre vue. La question n'arrive que chez le lecteur avant le vote, chacun ne revoit que son propre bulletin, et les bulletins sont détruits au dépouillement. Le journal du serveur n'enregistre jamais le contenu des messages. Limite inévitable : dans un petit groupe, un résultat comme 3 voix sur 3 laisse deviner les votes.
- **Coupures** : un jeton privé, gardé dans le navigateur, rend sa place, son avatar et son vote. Lecteur absent 15 s : la carte passe au suivant. Hôte absent 45 s (3 min au salon) : le rôle est transmis. Plus personne : la partie se fige.
- **Tirage** : cinq manches égales, catégories alternées, duo 41-42 inséparable, 89 dans les trois dernières, 100 toujours en dernier.
- **Écran TV** : `/tv/CODE`. Il ne vote pas et ne reçoit aucun secret.
- **Musique** : tout le monde étant dans la même pièce, un seul appareil la joue, la télé si son son est activé, sinon le téléphone de l'hôte. Chacun peut la régler chez soi dans le menu. Volume : `VOLUME` dans `src/client/son.ts`.
- **Abus** : 25 codes erronés en 10 minutes bloquent l'adresse quelques minutes. Un salon est oublié après 4 h sans activité.

### Modifier

Textes des questions : `src/server/questions.json`. Intensités et règles de tirage : `src/server/moteur/pioche.ts`. Durées, noms des manches, règles surprises : `src/shared/config.ts`. Titres des prix : `src/server/moteur/palmares.ts`. Après un changement de message entre client et serveur, augmenter `PROTOCOLE` dans `src/shared/protocol.ts`.

## Ressources

- Logo, portraits, mascotte et trophée 3D : images fournies par l'auteur du projet (créées avec ChatGPT), recadrées et allégées dans `src/client/images/`.
- Musique : « Sergio's Magic Dustbin », Kevin MacLeod ([incompetech.com](https://incompetech.com)), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr), volume lissé et adaptée en boucle par `scripts/musique.py`. Le crédit affiché dans « Comment jouer ? » est obligatoire.
- Style « Midnight Bordeaux » : couleurs et dégradés en tête de `src/client/style.css`. Icônes, podium, décors et bruitages créés pour ce jeu.
- Icône de l'application : image fournie par l'auteur, déclinée dans `public/icones/` (`512-android.png` a des marges, pour les Android qui découpent en rond).
- Image de partage : `node scripts/images.mjs`, serveur lancé.
- Polices [Poppins](https://fonts.google.com/specimen/Poppins), [Nunito](https://fonts.google.com/specimen/Nunito) et [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), licence SIL Open Font, servies par le jeu lui-même.
