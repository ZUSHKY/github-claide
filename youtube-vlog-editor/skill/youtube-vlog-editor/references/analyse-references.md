# Analyser une vidéo de référence

But : en tirer une direction artistique **originale** et réutilisable (des principes, pas une copie
du style, des graphismes ou des musiques d'un autre créateur).

## Sources acceptées
- Fichier vidéo local fourni par l'utilisateur (le plus fiable).
- Lien YouTube : Claude ne peut ni regarder ni écouter une vidéo en ligne directement. Demander à
  l'utilisateur un fichier local (téléchargé dans le respect des conditions du site et des droits)
  ou des captures d'écran / extraits. Ne rien affirmer sur une vidéo seulement vue par son titre.

## Procédure
1. **Mesures** : `python3 <skill>/scripts/analyze_reference.py <video> [--max-sec 600]` →
   `report.md`, `report.json`, planches-contacts, une image par plan
   (dossier `~/.cache/youtube-vlog-editor/references/<nom>/`).
2. **Regarder** les planches-contacts avec l'outil Read (images) : cadrages, part de face-cam vs
   paysage, textes à l'écran, styles de titres, couleur (température, contraste, saturation),
   zooms visibles (même sujet de plus en plus serré sur des plans consécutifs).
3. **Écouter** : extraire des fenêtres audio pertinentes (hook, un gag, une séquence musicale),
   `ffmpeg -ss T -t 20 -i ref -vn -ac 1 -ar 16000 win.wav`, transcrire avec whisper si utile.
   Les bruitages se déduisent du son + de l'image ; un bruitage non vérifié est noté « supposé ».
4. **Zoomer sur les moments clés** : pour un gag ou une transition, extraire toutes les images
   d'une fenêtre courte (`-vf fps=12`) pour voir le zoom/l'animation image par image.
5. **Synthèse** dans `direction-artistique.md` > « Références analysées » :
   - passages réellement examinés (liste de timecodes) — le reste est « non analysé » ;
   - rythme mesuré (coupes/min global et par tranche, durées de plans) ;
   - découpes, zooms, transitions, animations, textes observés ;
   - colorimétrie observée (luminance/saturation mesurées + observation visuelle) ;
   - storytelling (structure, hook, relances) ;
   - mixage (LUFS intégré, rapport voix/musique perçu sur les passages écoutés) ;
   - **adopté** (règle originale qu'on en tire) / **rejeté**.
6. Montrer la synthèse à l'utilisateur et lui demander ce qu'il veut garder avant de l'intégrer.

## Grille d'analyse

| Axe | Questions |
|---|---|
| Rythme | Coupes/min ? Où ça accélère/ralentit ? Durée des plans voyage vs parlé ? |
| Découpes | Jump cuts ? Silence gardé pour les gags ? Coupes sur la musique ? |
| Zooms | Fréquence, amplitude, cut vs animé, déclencheurs (punchline, réaction) |
| Transitions | Dans le plan, match cuts, effets, sons de transition |
| Bruitages | Types (whoosh, impact, pop, ding, scratch), fréquence, niveau |
| Animations | Titres, callouts, flèches, cadres, freeze frames, durée d'entrée/sortie |
| Couleur | Look global, cohérence entre plans, peaux, ciels, noirs |
| Storytelling | Hook, structure, relances, outro, CTA |
| Mixage | LUFS, voix vs musique, ambiances, silences |

Limites à rappeler : la détection de scène confond flashs/whip pans et coupes et rate les fondus
lents ; les mesures de couleur sont des moyennes sur des images échantillonnées.
