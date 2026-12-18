# Crédits et licences des ressources

Le code de Kõra est sous licence MIT (voir `LICENSE`). Les ressources tierces gardent leur propre licence :

| Ressource | Fichier | Auteur | Licence | Source |
|---|---|---|---|---|
| Renard (modèle) | `assets/models/fox.glb` | PixelMannen | CC0 1.0 | [Khronos glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox) |
| Renard (rig et animations) | `assets/models/fox.glb` | tomkranis | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | idem |
| Renard (conversion glTF) | `assets/models/fox.glb` | @AsoboStudio et @scurest | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | idem |
| Police Shippori Mincho B1 | `assets/fonts/mincho-*.woff2` | FONTDASU | [SIL OFL 1.1](https://openfontlicense.org) | Google Fonts |
| Police Zen Kaku Gothic New | `assets/fonts/gothic-*.woff2` | Yoshimichi Ohira | [SIL OFL 1.1](https://openfontlicense.org) | Google Fonts |
| three.js | `vendor/three.module.min.js` | auteurs de three.js | MIT | npm `three` |
| postprocessing | `vendor/extras.module.min.js` | Raoul van Rüschen (pmndrs) | Zlib | npm `postprocessing` |
| GLTFLoader, SkeletonUtils, meshopt decoder | `vendor/extras.module.min.js` | three.js, Arseny Kapoulkine | MIT | npm `three`, `meshoptimizer` |

Modifications : le renard a été optimisé avec [glTF-Transform](https://github.com/donmccurdy/glTF-Transform)
(texture réduite à 512 px en WebP) et recoloré en « esprit » par un shader dans le jeu.

## Textures et modèles Poly Haven (CC0 1.0 — domaine public)

Téléchargés depuis [Poly Haven](https://polyhaven.com) via son [API publique](https://github.com/Poly-Haven/Public-API),
puis réduits (512 px, 1024 px pour le plancher) et convertis en WebP ; modèles simplifiés et compressés (meshopt)
avec glTF-Transform. Aucune attribution n'est exigée, mais merci aux auteurs :

| Ressource | Fichiers | Auteurs |
|---|---|---|
| Hinoki Planks (plancher de la passerelle) | `assets/textures/hinoki_planks_*` | Charlotte Baglioni |
| Japanese Cedar Planks (bois laqué) | `assets/textures/japanese_cedar_planks_*` | Charlotte Baglioni, Rico Cilliers |
| Mossy Rock (lanternes de pierre) | `assets/textures/mossy_rock_*` | Rob Tuytel |
| Granite Wall (escalier, socles) | `assets/textures/granite_wall_*` | Dimitrios Savva |
| Rock Face (roches) | `assets/textures/rock_face_*` | Greg Zaal, Dario Barresi |
| Leafy Grass (mousse, feuillage) | `assets/textures/leafy_grass_*` | Charlotte Baglioni |
| Pine Bark (pins) | `assets/textures/pine_bark_*` | Dimitrios Savva |
| Sakura Bark (cerisiers) | `assets/textures/sakura_bark_*` | Charlotte Baglioni |
| Grey Roof Tiles (toits des pagodes) | `assets/textures/grey_roof_tiles_*` | Rob Tuytel |
| Clay Plaster (murs des pagodes) | `assets/textures/clay_plaster_*` | Amal Kumar |
| Namaqualand Boulder 05 (socles des îles) | `assets/models/boulder.glb` | Jenelle van Heerden, Dario Barresi |
| Moon Rock 02 (rochers) | `assets/models/rock.glb` | Rico Cilliers, Greg Zaal, Jenelle van Heerden |

## Illustrations de la boutique et des pièces

Fournies par l'auteur du jeu : enseigne « Boutique » (`assets/ui-shop.webp`, dont est tirée l'enseigne « Classement » `assets/ui-rank.webp`), pièce d'or au tourbillon et au torii
(`assets/textures/coin.webp`, `assets/ui-coin.webp`) et planche des quinze masques (vignettes `assets/skins/*.webp`,
qui servent aussi de modèle aux textures des masques en 3D). La vignette `assets/skins/kora.webp` est un rendu du masque 3D du jeu.

## Musique des parties

`assets/audio/music/partie.mp3` : « Chinese Music », par Art_Roseman. Fichier fourni par l'auteur du jeu
(nom d'origine `art_roseman-chinese-music-649524.mp3`, qui correspond au format des téléchargements de Pixabay, sous
[licence de contenu Pixabay](https://pixabay.com/service/license-summary/) : utilisation gratuite, y compris dans un jeu,
sans attribution obligatoire). Réencodé en MP3 128 kb/s ; la boucle est faite par le jeu, sans modifier le morceau.

## Sons et instruments (CC0 1.0 — domaine public)

Tous les sons sont en CC0 : utilisation commerciale autorisée, sans attribution obligatoire.
Ils ont été découpés, nettoyés, normalisés et convertis en MP3 mono (compatible iOS et Android).

| Ressource | Fichiers | Source |
|---|---|---|
| Đàn tranh, cithare sœur du koto (notes et glissandos) | `assets/audio/koto-*` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL), Sam Gossner et contributeurs |
| Psaltérion pincé (joué comme un shamisen) | `assets/audio/shamisen-*` | VCSL |
| Flûte à bec ténor avec vibrato (jouée comme un shakuhachi : glissé et souffle ajoutés) | `assets/audio/shaku-*` | VCSL |
| Grosse caisse, tambour sur cadre, tom (joués comme des taiko) | `assets/audio/taiko-*` | VCSL |
| Tambour à fente (bois), gong, carillons à main | `assets/audio/wood-*`, `gong`, `chime-*` | VCSL |
| Souffles, tissu, glissade, impacts, pas, interface | `assets/audio/woosh*`, `cloth*`, `slide1`, `land*`, `step-wood`, `hit-*`, `ui-*` | [Kenney](https://kenney.nl) (Foley Sounds, RPG Audio, Casino Audio, Impact Sounds, Interface Sounds), via [open-game-sfx-index](https://github.com/Mcamento8/open-game-sfx-index) et [game-assets](https://github.com/eturner58/game-assets) |

La musique du menu n'est pas un fichier enregistré : elle est composée en direct par le jeu (`src/audio.js`)
à partir de ces échantillons.
