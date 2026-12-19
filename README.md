# Kõra — l'esprit du vent

Course sans fin en 3D pour téléphone, open source. Kõra est un petit esprit en forme de masque de papier, porté par le vent.
Les cerfs-volants sacrés qui retenaient les orages ont été coupés : Kõra doit ramasser leurs offrandes,
des pièces d'or dispersées au sommet du monde, avant que la Grande Tempête ne s'abatte sur la vallée.

Kõra file sur une passerelle de bois suspendue au-dessus d'une mer de nuages, poursuivi par la Grande Tempête
et ses **kitsune**, des renards-esprits qui surgissent dès le premier faux pas.

| Geste | Action |
| --- | --- |
| Glisser à gauche / à droite | Changer de voie, ou **tourner** à l'approche d'un virage |
| Glisser vers le haut | Sauter (planches manquantes, barrières de bambou, tonneaux, tas de feuilles…) |
| Glisser vers le bas | Passer sous les cordes sacrées, les portes shōji, les lanternes volantes (et retomber vite pendant un saut) |

- **Pièces d'or** (au tourbillon de vent et au torii) : à ramasser (+10 points chacune). Elles s'ajoutent à la bourse pour la boutique.
- **Obstacles** : en cas de choc, Kõra trébuche et les kitsune de l'orage se rapprochent. Deux chocs en 5 secondes et ils le rattrapent.
- **Cordes sacrées**, **planches manquantes**, **trous cachés sous les feuilles**, **virage raté** : fin de la partie.
- La vitesse augmente en douceur avec la distance (≈ 15 m/s dès 1 000 m, 17,5 m/s à 2 000 m, 20,5 m/s à 4 000 m),
  comme les obstacles : le jeu devient vite intéressant, et les très gros scores restent possibles. Le record est gardé sur le téléphone.

### Les obstacles

| Obstacle | Où | Comment passer |
| --- | --- | --- |
| Lanternes de pierre | partout | changer de voie (ou sauter) |
| Lions-gardiens (komainu) | partout | changer de voie |
| Barrière de bambou | partout, dès ~80 m | sauter (ou changer de voie quand elle ne barre pas tout) |
| Corde sacrée | partout, dès ~110 m | glisser dessous |
| Porte shōji suspendue | partout, dès ~160 m | glisser dessous, ou changer de voie |
| Tonneaux de saké qui roulent vers Kõra | partout, dès ~270 m | changer de voie ou sauter |
| Planches manquantes | partout | sauter |
| Pont suspendu : trois passerelles de cordes ; celles des côtés se balancent et ne touchent celle du milieu que par moments ; l'une a perdu des planches | partout, dès ~150 m | changer de voie au bon moment (quand les passerelles se touchent), ou sauter le trou |
| Bifurcation : une voie s'écarte sur une passerelle étroite (panneau rouge), pleine de pièces mais avec des planches manquantes ; les deux autres restent sur le chemin sûr | partout, dès ~70 m | choisir son chemin avant l'embranchement (on ne peut plus passer de l'un à l'autre ensuite) |
| Éclairs (la voie visée s'entoure d'un cercle violet) | nuages | changer de voie |
| Bancs de poissons qui traversent | océan | bas : sauter ; haut : glisser |
| Tas de feuilles : un tourbillon signale un trou caché | automne | sauter ou changer de voie |
| Étals qui débordent, lanternes volantes | marché nocturne | changer de voie ; glisser |
| Plaques de glace (impossible de changer de voie dessus), suivies de lanternes | neige | choisir sa voie avant la glace |
| Bambous qui s'abattent en travers | bambouseraie | sauter |

### Direction artistique : « Estampe au crépuscule »

Papier chaud, encre, laque vermillon. Le temps passe avec la distance parcourue :
**heure dorée → crépuscule → nuit étoilée → aube**, puis ça recommence. Ciel peint, montagnes à facettes
éclairées par le soleil et coiffées de neige, mer de nuages, îles flottantes avec pins et pagodes,
cerfs-volants au loin, pétales dans le vent. Les lanternes de pierre et de papier s'allument quand la nuit tombe.
Un arbre sur trois est un cerisier en fleurs. Des hirondelles et des grues du Japon en V (ailes articulées qui battent et planent) traversent le ciel,
des carpes koï nagent dans le monde sous-marin, et de temps en temps **un grand dragon (ryū)** passe devant le joueur :
tête sculptée, bois de cerf dorés, moustaches, crinière de flammes, écailles, griffes, corps vert de jade
qui devient multicolore à partir du milieu, et sa perle sacrée qui file devant lui… de quoi le distraire.

### Rendu « cinéma »

- **Post-traitement** ([pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)) : bloom sur les lanternes et le soleil,
  tone mapping neutre, étalonnage des couleurs qui suit l'heure du jour (ombres froides, lumières chaudes), vignettage.
- **Ombres portées** par le soleil, **reflets du ciel** (carte d'environnement recalculée à partir du ciel peint).
- **Matériaux PBR photoscannés** ([Poly Haven](https://polyhaven.com), CC0) : planches de hinoki, cèdre laqué, pierre moussue,
  granit, écorces de pin et de cerisier, tuiles… projetés en « triplanaire » et teintés par la palette de l'estampe.
- **Modèles 3D glTF** : renards-esprits riggés et animés ([Khronos glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)),
  rochers photoscannés sous les îles flottantes (Poly Haven), optimisés avec [glTF-Transform](https://github.com/donmccurdy/glTF-Transform).
- **Kõra** : masque sculpté en papier washi, intérieur laqué vermillon et or, flamme intérieure, bandelettes *shide* dans le vent.
- **Effets** : traînées de vent avec la vitesse, poussière à l'atterrissage, étincelles, angle de vue qui s'ouvre en accélérant,
  secousse de caméra aux chocs.
- **Qualité adaptative** : 3 niveaux (complet / allégé / minimal) choisis automatiquement pour viser 60 images/s.
  Pour forcer un niveau : `index.html?qualite=0`, `1` ou `2`.

Toutes les ressources tierces et leurs licences sont listées dans [assets/CREDITS.md](assets/CREDITS.md).

### Les sept dimensions

1. **Le monde de base** : la passerelle vermillon au-dessus de la mer, sakuras et pagodes.
2. **Le monde des nuages** : Kõra y monte par un grand escalier sous un tunnel de portiques (ou par un portail s'il est déjà
   passé par les nuages) et arrive sur une passerelle de marbre et d'or posée sur les nuages.
3. **Le Palais du Dragon des mers** : monde sous-marin, coraux, algues, poissons koï et bulles.
4. **Les Monts d'automne** : érables rouges, cascades et feuilles qui tombent.
5. **Le Marché nocturne des esprits** : guirlandes de lanternes, échoppes et masques flottants.
6. **Le Temple sous la neige** : cèdres enneigés, flocons et aurore dans le ciel.
7. **La Bambouseraie au clair de lune** : bambous géants et lucioles.

Chaque partie commence dans le monde de base. Ensuite, au bout d'une distance tirée au hasard **entre 400 et 600 m**
(à chaque fois), Kõra traverse un tunnel de portiques (un *portail*) qui l'emmène dans une dimension tirée au sort,
nuages compris, jamais la même deux fois de suite : chaque partie a son propre parcours.
La musique change de gamme, de tempo et d'instruments à chaque dimension.

Une **huitième dimension secrète**, le **Cœur de la Tempête** (ciel violet et or, éclairs),
rejoint le tirage une fois les sept cerfs-volants sacrés réunis.

### L'histoire : cerfs-volants sacrés, légendes et renards

- **Sept cerfs-volants sacrés**, un caché dans chaque dimension, flottent en hauteur dans une colonne de lumière :
  il faut sauter pour les attraper. Une fois les sept réunis, une scène de fin raconte la suite de l'histoire et
  ouvre le Cœur de la Tempête.
- **Rouleaux de légende** : rares, posés sur la passerelle. Chacun révèle un des 12 fragments de la légende de Kõra.
- **Livre des légendes** (bouton *Légendes* du menu) : les cerfs-volants trouvés, les fragments de la légende,
  et les secrets des renards.
- **Les renards** : chaque fois que les kitsune rattrapent Kõra, l'écran de fin révèle un de leurs 8 secrets
  (pourquoi ils le poursuivent).

### Bonus, missions, défi du jour

- **Bonus** à ramasser (environ un tous les 250 m) :
  **éventail** 扇 (attire les pièces pendant 10 s), **omamori** 守 (protège d'un choc, même fatal),
  **envol** 凧 (Kõra s'envole 6 s accroché à un cerf-volant, au-dessus des obstacles et des trous, et prend les virages tout seul).
- **Missions** : trois à la fois (par exemple « Ramasse 60 pièces en une partie », « Saute 8 barrières de bambou »,
  « Traverse 3 dimensions en une partie »). Les trois réussies, le **multiplicateur de score** monte de 1 (jusqu'à ×30)
  et une nouvelle série, plus difficile, commence. Le score vaut (mètres + 10 par pièce) × multiplicateur.
- **Défi du jour** (bouton au menu) : le même parcours pour tout le monde pendant une journée (dimensions, obstacles et
  bonus tirés avec une graine commune), avec son record du jour et son propre onglet dans le classement.
- **Seconde chance** : une fois par partie, après une chute ou un choc fatal, on peut repartir pour 150 pièces
  (prises dans la bourse, puis dans les pièces de la partie) : un cerf-volant tire Kõra de là quelques secondes.
- **Paliers** : à chaque millier de mètres, grand gong, pluie de pétales et bannière (千 1 000 m, 二千 2 000 m…).
- **Kõra expressif** : une bulle au-dessus de sa tête montre ce qu'il ressent (joie quand il enchaîne les pièces ou
  attrape un bonus, peur quand un obstacle arrive droit sur lui, tournis quand il trébuche, émerveillement aux paliers),
  avec un petit bond de joie ou un tremblement.

### Boutique de masques et de traînées

Depuis le menu, le bouton **Boutique** ouvre un magasin pour Kõra, payé avec les pièces ramassées en course
(jamais avec de l'argent réel). Kõra tourne lentement sur lui-même au-dessus du catalogue pour montrer l'objet choisi.
La boutique a deux parties, **Masques** (面) et **Traînées** (風) ; dans chacune, des filtres trient par rareté
(Tous, Communs, Rares, Légendaires, et Bonus pour les masques).

| Rareté | Masques (prix en pièces) |
|---|---|
| Origine (gratuit) | Kõra, le masque de papier washi |
| Commun (bordure argentée) | Momo 200 · Matcha 250 · Ume 300 · Kinako 350 · Asagi 400 · Mikan 450 · Kohaku 500 |
| Rare (bordure bleue) | Tora 1 000 · Hannya 1 250 · Nami 1 500 · Hotaru 2 000 |
| Légendaire (bordure dorée animée) | Yatagarasu 5 000 · Byakko 7 500 · Kagutsuchi 10 000 |
| Bonus (bordure vermillon) | Daruma 3 000 |

- Un achat demande une confirmation (second appui), retire le prix de la bourse et équipe aussitôt le masque.
  Impossible d'acheter sans assez de pièces, ou d'acheter deux fois le même masque.
- Changer de masque parmi ceux que l'on possède est gratuit. Le masque porté se voit au menu, dans la boutique et en course.
- Les masques légendaires ont leurs effets en course aussi : aura violette et plumes (Yatagarasu), aura glaciale et
  cristaux (Byakko), fissures incandescentes et braises (Kagutsuchi). Leur achat déclenche une animation spéciale.
- **Traînées** (partie *Traînées*) : 15 effets animés derrière Kõra, qui suivent sa vraie trajectoire (virages,
  changements de voie, sauts), s'allongent avec la vitesse et s'effacent doucement. Une seule traînée portée à la fois,
  indépendamment du masque ; « Sans traînée » ou le bouton *Retirer* l'enlèvent. Au menu et dans la boutique, la
  traînée choisie dessine un anneau autour de Kõra (aperçu en temps réel). Les anciennes traînées de la version 25
  sont reprises : les lucioles deviennent Kitsunebi, les flammes sont remboursées (1 800 pièces).

| Rareté | Traînées (prix en pièces) |
|---|---|
| Commune (un seul effet, sobre) | Souffle du vent 250 · Sakura 350 · Braises 300 · Encre Sumi 450 · Rosée 300 · Vent de bambou 350 · Brume matinale 400 |
| Rare (deux effets, plus lumineux) | Kitsunebi 1 200 · Vague impériale 1 500 · Calligraphie sacrée 1 800 · Foudre de Raijin 2 000 · Danse du Momiji 1 400 |
| Légendaire (effets superposés, animation d'acquisition) | Ryū ancestral 7 500 · Malédiction de l'Oni 6 000 · Héritage de Tsukuyomi 10 000 |

- Technique des traînées : au plus deux rubans (bandes de triangles posées sur le chemin parcouru, motif calculé
  par un petit shader : vent, encre, vague, nébuleuse, flammes, foudre, écailles de dragon) et trois couches de
  particules (sprites dessinés sur une toile). Tout est créé une fois et réutilisé ; le nombre de particules
  (45 / 80 / 130 par couche) et de segments suit la qualité du rendu ; au plus 6 appels de dessin. Les effets
  s'estompent près de la caméra et restent sous Kõra à l'écran, sans masquer les obstacles.
- Purement cosmétique : aucun avantage de jeu. La bourse, les masques achetés et le masque porté sont sauvegardés
  sur le téléphone (ils restent après fermeture du jeu).

### Classement entre amis

À la première ouverture, le jeu demande de choisir un **nom d'esprit** (3 à 16 caractères, unique, définitif).
Ensuite, le meilleur score de chacun est envoyé automatiquement après chaque partie, avec le masque porté.

- Bouton **Classement** au menu : tous les joueurs, du meilleur score au plus petit, avec leur masque ; ta ligne est mise en évidence.
- Onglet **Défi du jour** : le classement du jour (une fiche par joueur et par jour, dans la collection `daily`).
- En fin de partie, le parchemin indique ton rang (« 3ᵉ sur 12 »).
- Hors connexion, on joue normalement : le score part dès le retour du réseau.
- Le nom est lié au téléphone (navigateur) : effacer les données du site fait perdre le nom.

Le classement utilise [Firebase](https://firebase.google.com) (formule gratuite) : connexion anonyme et base Firestore,
appelées directement depuis le jeu. Pour l'activer :
1. Créer un projet Firebase, y ajouter une application Web, activer la connexion **Anonyme** (Authentication)
   et créer une base **Firestore** en mode production.
2. Coller le contenu de [`firestore.rules`](firestore.rules) dans l'onglet « Règles » de Firestore et publier.
   Ces règles empêchent de prendre un nom déjà pris, de modifier la fiche d'un autre joueur ou de faire baisser un score.
   (À refaire quand le fichier change : le défi du jour a ajouté la règle `daily`.)
3. Renseigner `apiKey` et `projectId` dans [`src/config.js`](src/config.js) (ces valeurs ne sont pas secrètes).

Tant que `src/config.js` est vide, le jeu fonctionne sans classement. Pour tester avec les émulateurs Firebase :
`index.html?emu=1` (authentification sur le port 9099, Firestore sur le port 8080).

### Son

Identité sonore japonaise faite de **vrais instruments enregistrés** (banques libres CC0, voir les crédits) :
koto, shamisen, shakuhachi, taiko, gong et carillons. La musique du menu est **composée en direct** par le jeu :
- au menu, un koto lent et des phrases de shakuhachi ;
- chaque dimension a sa gamme et ses instruments.

Pendant les parties, c'est un **morceau enregistré** qui joue (`assets/audio/music/partie.mp3`, voir les crédits).
Il démarre quand Kõra s'élance et tourne en boucle : la copie suivante repart du début une mesure avant la fin,
calée sur le tempo (128 BPM), pendant que la fin s'efface en fondu ; on n'entend ni blanc ni coupure.
Sa couleur change avec la dimension (plus feutré sous l'océan, par exemple). Si le fichier n'a pas pu être chargé,
le jeu revient à la musique composée en direct (couches qui s'ajoutent avec la vitesse).

Bruitages pour les déplacements, sauts, glissades, atterrissages, chocs, pièces (une note de plus à chaque
pièce enchaînée), enchaînements, records, boutons, fin de partie et boutique (achat, masque légendaire, équipement). La hauteur des sons répétitifs varie
légèrement, le nombre de voix est limité et un limiteur évite toute saturation.
Bouton haut-parleur pour couper le son. Sur iPhone, si le son ne sort pas, vérifier que le mode silencieux n'est pas activé.

## Jouer sur son téléphone

Le jeu est une **PWA** (application web installable) : pas besoin d'App Store ni de Play Store.

1. Ouvrir le lien du jeu dans le navigateur du téléphone.
2. **iPhone (Safari)** : bouton Partager → « Sur l'écran d'accueil ».
   **Android (Chrome)** : menu ⋮ → « Installer l'application » ou « Ajouter à l'écran d'accueil ».
3. Lancer Kõra depuis l'icône : plein écran, et ça marche hors ligne.

## Lancer en local

Aucune dépendance, aucun build. Depuis la racine du dépôt :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000. Pour tester sur un téléphone du même Wi-Fi,
utiliser l'adresse IP de l'ordinateur (ex. `http://192.168.1.20:8000`).

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html`, `src/style.css` | Page unique : canvas 3D, score, menus (polices libres auto-hébergées) |
| `manifest.webmanifest`, `sw.js` | Installation sur l'écran d'accueil et mode hors ligne |
| `src/main.js` | Boucle de jeu : course, virages, sauts, glissades, collisions, caméra, écrans. Les réglages (vitesse, saut…) sont en haut du fichier |
| `src/render.js` | Rendu : post-traitement, ombres, reflets du ciel, étalonnage, qualité adaptative |
| `src/assets.js` | Chargement des modèles glTF (compressés meshopt) |
| `src/pbr.js` | Matériaux PBR texturés (projection triplanaire teintée par la palette) |
| `src/world.js` | Passerelle générée à l'infini, placement des obstacles, pièces d'or, lumières des lanternes, tempête |
| `src/obstacles.js` | Obstacles : barrière de bambou, shōji, komainu, tonneaux, et ceux de chaque dimension (éclairs, poissons, feuilles, étals, glace, bambous) |
| `src/atmosphere.js` | Palettes de couleurs, cycle jour/nuit, ciel peint (shader), soleil, brouillard |
| `src/materials.js` | Matériaux et shaders : nuages, montagnes, mer de nuages, halos |
| `src/scenery.js` | Décors (torii, lanternes de pierre, îles, pins, pagodes…), montagnes lointaines, cerfs-volants, pétales |
| `src/kora.js` | Le personnage : masque sculpté, flamme, cordon, bandelettes et rubans simulés, effets des masques légendaires |
| `src/trails.js` | Les 15 traînées : rubans qui suivent la trajectoire, particules, tête du dragon, aperçu en anneau |
| `src/skins.js` | Catalogue des masques et des traînées, textures peintes de chaque masque, sauvegarde de la bourse et des achats |
| `src/shop.js` | La boutique : catalogue, filtres, achat, équipement, animations |
| `src/leaderboard.js`, `src/rankui.js`, `src/config.js`, `firestore.rules` | Classement en ligne : nom, envoi des scores, écrans, réglages Firebase et règles de sécurité |
| `assets/skins/` | Vignettes des masques pour la boutique |
| `src/kitsune.js` | Les renards-esprits qui poursuivent Kõra (modèle animé) |
| `src/input.js` | Gestes de glissement et clavier |
| `src/story.js` | Textes de l'histoire : cerfs-volants sacrés, légende, secrets des renards, fin |
| `src/progress.js` | Progression sauvegardée : cerfs-volants, rouleaux, missions et multiplicateur, défi du jour (graine) |
| `src/pickups.js` | Bonus (éventail, omamori, envol), cerfs-volants sacrés et rouleaux sculptés en 3D, effets sur Kõra |
| `src/fauna.js` | Hirondelles, grues, carpes koï et dragon, sculptés en 3D |
| `src/fx.js` | Étincelles, poussière, traînées de vent |
| `src/audio.js` | Moteur audio : musique du menu composée en direct, morceau des parties en boucle, bruitages (Web Audio) |
| `assets/audio/` | Échantillons d'instruments et bruitages (MP3, CC0) |
| `src/palette.js` | Couleurs du personnage |
| `assets/` | Modèles glTF, textures WebP, polices, et `CREDITS.md` (licences) |
| `vendor/` | [Three.js](https://threejs.org) r187, GLTFLoader, décodeur meshopt et postprocessing, inclus pour fonctionner hors ligne |

Les décors de chaque segment sont fusionnés par matériau, les pièces sont instanciées (≈ 180 appels de dessin par image,
ombres et post-traitement compris), et la qualité baisse toute seule si le téléphone n'arrive pas à suivre.

Astuce de test : `index.html?depart=1500` démarre la course comme si on avait déjà parcouru 1500 m (plus rapide, plus d'obstacles,
dans la dimension où l'on serait à ce moment-là).
`?dim=3` démarre directement dans une dimension (0 à 6 dans l'ordre de la liste ci-dessus, 7 pour le Cœur de la Tempête), et `?essai=1`
change de dimension tous les 150 m environ pour les parcourir rapidement.

Scène d'ouverture : à chaque partie (Jouer ou Rejouer), les kitsune sortent de la tempête dans le dos de Kõra ;
il sursaute (« ! »), regarde derrière lui, puis détale pendant que la caméra passe de face à derrière lui (environ 3 s).
Toucher l'écran la passe. `?intro=0` la désactive pour les tests.

Après une modification, augmenter `VERSION` dans `sw.js` pour que les joueurs reçoivent la mise à jour.

## Mise en ligne

Le workflow `.github/workflows/pages.yml` publie le jeu sur GitHub Pages à chaque push sur `main`
(Settings → Pages → Source : « GitHub Actions »).

## Licence

MIT, voir [LICENSE](LICENSE).
