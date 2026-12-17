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
