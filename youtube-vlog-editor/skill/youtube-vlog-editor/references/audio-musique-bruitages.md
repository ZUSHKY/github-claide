# Musique, bruitages, synchronisation, mixage

## Droits (avant tout)
- Seuls les dossiers déclarés dans `mon-setup.md` > « Bibliothèques audio autorisées » sont
  utilisables. Pour chaque dossier, l'utilisateur indique la source et la licence (ex. abonnement
  avec licence YouTube, musique composée par lui, pack acheté avec droits de publication).
- Fichier hors de ces dossiers, licence inconnue, ou abonnement expiré signalé → ne pas utiliser,
  demander.
- Jamais de téléchargement, jamais de musique extraite d'une autre vidéo (y compris les
  références).
- Le rapport final liste chaque fichier audio utilisé + source + licence déclarée, et rappelle
  de déclarer la licence/whitelister la chaîne si le fournisseur l'exige (Content ID).

## Indexer la bibliothèque
`base_layer.fx_index("<dossier>")` (durée, catégorie déduite du chemin, BPM des musiques ; cache
`.fx_index.json` dans le dossier) — ou `ffprobe` simple. Ne jamais lister « au hasard » : choisir
d'après la séquence (énergie, tempo, ambiance) et proposer 2–3 options à l'utilisateur pour la
musique principale si la consigne ne la précise pas.

## Choix musical par régime
- Hook : morceau à forte identité, ou le drop du morceau du climax.
- Parlé / humour : bed discret, ou silence musical complet pour que la blague respire.
- Voyage : morceau porteur, le montage suit la musique (intro → montée → drop = plus beau plan).
- Changement de séquence = changement ou coupure de musique (sur un temps, ou avec un whoosh /
  riser de la bibliothèque).

## Synchronisation musicale
1. `base_layer.beats_in("<musique.wav>")` → `bpm`, `beats` (s), `confidence`. Confiance faible
   (morceau ambient/rubato) → caler à l'oreille sur les accents audibles, en extrayant des fenêtres
   courtes, et le dire.
2. Positionner le morceau (`place_audio(nom, fichier, at_sec, track_index)`), puis convertir les
   temps du morceau en temps timeline (`at_sec + beat`).
3. Coupes des séquences voyage : `quantize_cuts(coupes, beats, tol=0.25)` → reconstruire la
   séquence avec les nouveaux points (nouvelle version de la copie). La parole gagne toujours :
   pas de coupe au milieu d'un mot pour tomber sur le temps.
4. Faire coïncider : drop ↔ plus beau plan / révélation ; fin du morceau ↔ fin de séquence
   (couper la musique sur une fin de phrase musicale, jamais au milieu, sinon fondu ≥ 0,5 s).

## Pré-mixage sur copies (les originaux ne sont pas modifiés)
L'API ne règle pas de façon fiable le volume des clips ni l'automation Fairlight. On prépare
donc des fichiers dérivés dans `<dossier du projet>/YVE-medias/audio/` (pas dans un cache : ils sont
importés dans Resolve et doivent rester en place). Attention : `music_bed` et `sfx_at` de
`base_layer` écrivent dans `~/.cache/resolve-mcp-bridge/work` → ne pas les appeler tels quels ;
générer le fichier avec ffmpeg (mêmes filtres : `volume`, `afade`, `-t`) dans `YVE-medias/audio/`,
puis le poser avec `place_audio(nom, chemin, at_sec, track_index)`. Recettes :
- Bed musical : `ffmpeg -i piste -t <durée> -af "volume=-16dB,afade=t=in:st=0:d=0.5,afade=t=out:st=<durée-2>:d=2" -ar 48000 YVE-medias/audio/bed.wav` puis `place_audio`.
- Bruitage : copie ajustée (`volume=<gain>dB`) dans `YVE-medias/audio/` si le gain change, sinon le fichier
  d'origine de ta bibliothèque, puis `place_audio(nom, fichier, at_sec, track_index=3)`.
- **Ducking** (musique qui baisse sous la voix) : 1) rendu de contrôle de la timeline *sans*
  musique ; 2) extraire sa piste son (`dialog.wav`) ; 3)
  ```sh
  ffmpeg -i bed.wav -i dialog.wav -filter_complex \
    "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=450:makeup=1[d]" \
    -map "[d]" -ar 48000 bed_ducked.wav
  ```
  4) poser `bed_ducked.wav` à 0 s. À refaire si les coupes changent.
- Pistes : A1 dialogue (rushs), A2 musique, A3 bruitages, A4 ambiances additionnelles.

## Bruitages (vocabulaire de départ)
| Moment | Bruitage type | Niveau |
|---|---|---|
| Zoom comique (cut) | impact / « boom » court, record scratch, ding | proche de la voix |
| Zoom animé rapide | whoosh court | -6 dB sous la voix |
| Texte-gag qui apparaît | pop / click | -10 dB |
| Silence gênant | grillons, vent | discret |
| Transition de lieu | whoosh, riser → impact | selon musique |
| Freeze frame | rewind / camera shutter | -6 dB |
Calage à l'image près : extraire les images autour de l'action (`ffmpeg -ss T -t 1 -vf fps=fps`),
repérer l'image exacte, convertir en secondes timeline. Max ~1 bruitage comique toutes les
20–30 s : au-delà, ça devient du bruit.

## Ambiances
Garder le son réel des plans voyage (vagues, marché, vent) sous la musique : c'est l'immersion.
Si un plan DJI n'a pas de son utile (drone), ajouter une ambiance de la bibliothèque autorisée.

## Mix : cibles et contrôle
- Livraison YouTube : **-14 LUFS intégrés**, true peak **≤ -1 dBTP**.
- Voix : toujours intelligible ; musique sous la voix ~12–18 dB plus bas ; en régime voyage la
  musique peut monter au niveau « plein ».
- Mesurer sur le rendu de contrôle : `ffmpeg -i rendu.mp4 -af ebur128=peak=true -f null -`.
- Écart à la cible : corriger les niveaux des fichiers pré-mixés (re-générer) ; ou, avec l'accord
  de l'utilisateur, normaliser **une copie** du fichier final :
  ```sh
  ffmpeg -i final.mp4 -c:v copy -af loudnorm=I=-14:TP=-1:LRA=11 -c:a aac -b:a 320k -ar 48000 final_-14LUFS.mp4
  ```
- Manuel ❌ (à proposer dans le rapport) : Voice Isolation / Dialogue Leveler, EQ, de-esser,
  compresseur de bus voix dans Fairlight.
