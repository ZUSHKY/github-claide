# Kõra — l'esprit du vent

Jeu mobile open source. Kõra est un petit esprit en forme de masque de papier, porté par le vent.
Les cerfs-volants sacrés qui retenaient les orages ont été coupés : Kõra doit retrouver les fils
dispersés au sommet du monde avant que la Grande Tempête ne s'abatte sur la vallée.

> État : prototype. Écran titre et bac à sable de contrôle. Le gameplay arrive.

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
| `index.html` | Page unique, canvas plein écran |
| `manifest.webmanifest`, `sw.js` | Installation sur l'écran d'accueil et mode hors ligne |
| `src/engine.js` | Boucle de jeu, écran net (retina), entrées tactiles, scènes |
| `src/palette.js` | Couleurs et police (papier de riz, encre, vermillon) |
| `src/kora.js` | Le personnage, dessiné en code, rubans simulés |
| `src/scenery.js` | Décor : soleil, montagnes à l'encre en parallaxe, vent |
| `src/scenes/` | Écran titre et bac à sable |

Après une modification, augmenter `VERSION` dans `sw.js` pour que les joueurs reçoivent la mise à jour.

## Mise en ligne

Le workflow `.github/workflows/pages.yml` publie le jeu sur GitHub Pages à chaque push sur `main`
(Settings → Pages → Source : « GitHub Actions »).

## Licence

MIT, voir [LICENSE](LICENSE).
