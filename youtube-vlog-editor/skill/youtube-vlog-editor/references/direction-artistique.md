# Direction artistique — vlogs voyage + humour

Base de départ construite à partir des objectifs de l'utilisateur (moderne, fun, immersif,
dynamique, cinématographique, alternance humour / belles séquences de voyage).
**Aucune vidéo de référence n'a encore été analysée** : la section « Références analysées » en bas
est vide. Les chiffres ci-dessous sont des points de départ à ajuster avec les références et les
retours (`retours.md` prime).

## Identité en une phrase
Le spectateur voyage *avec* nous : on rit des galères en face caméra, puis le monde s'ouvre en
grand, en musique, avec une image soignée. Deux régimes qui se répondent.

## Les deux régimes

| | Régime « HUMOUR / PARLÉ » | Régime « VOYAGE / CINÉ » |
|---|---|---|
| Rythme | Serré : jump cuts, aucun silence > 0,3 s sauf effet comique | Respire : plans de 1,5–4 s, calés sur la musique |
| Cadrage | Alternance 1.0 / 1.12 / 1.25, zoom comique 1.4–1.6 | Plans larges, drone, gimbal ; pas de zoom numérique au-delà de 1.1 sur du 4K |
| Son | Voix devant, bruitages ponctuels, musique basse ou coupée | Musique devant, ambiances naturelles (vagues, rue, vent) mixées dessous |
| Texte | Textes-gags courts, réactions, callouts | Titre de lieu élégant, éventuellement date/heure/coordonnées |
| Couleur | Peaux naturelles, look léger | Look plus marqué (LUT créative), cohérent par séquence |

Alterner : jamais plus de ~90 s du même régime sans respiration ou relance.

## Structure narrative type (10–20 min)

1. **Hook (0–15 s)** : 2–4 plans du meilleur moment (le plus drôle ou le plus spectaculaire),
   phrase-teaser, coupure sèche au titre ou à l'intro. Pas de « salut tout le monde » avant le hook.
2. **Intro / enjeu (15–60 s)** : où on est, ce qu'on va faire, ce qui peut mal tourner.
3. **Séquences** (2–4 min chacune) : arrivée (plan d'établissement + titre de lieu) → découverte
   (parlé + B-roll) → galère ou gag (régime humour) → récompense (régime voyage, musique).
4. **Climax** : la plus belle séquence, la musique la plus forte, le montage le plus soigné.
5. **Outro (30–60 s)** : ressenti sincère, plan final qui respire, CTA court et naturel.

Points de relance toutes les 30–60 s : question, changement de lieu, gag, montée musicale,
texte à l'écran, effet sonore — pour garder l'attention.

## Grammaire du montage

- **Jump cut** : retirer hésitations et redites ; changer de cadrage à chaque saut pour masquer.
- **Zoom comique** : sur la punchline, le regard caméra, la réaction gênée. Version « cut » (saut
  instantané 1.0 → 1.4–1.6) + bruitage (impact, record scratch, « ding »). Version animée rapide
  (3–6 images) pour la surprise, lente (1–2 s) pour le drame ironique. Pas plus d'un toutes les
  ~45 s pour rester efficace.
- **Silence comique** : garder 0,5–1,5 s de silence gênant quand c'est la blague, éventuellement
  avec bruit de grillons ou zoom lent.
- **Cut sur l'action / match cut** : enchaîner deux lieux par un mouvement, une forme, une couleur.
- **J-cut** : le son du lieu suivant arrive 0,5–1 s avant l'image (immersion).
- **Coupes musicales** : séquences voyage coupées sur les temps (ou toutes les 2 mesures sur les
  passages lents), changement d'intensité au drop.
- **Montage parallèle / montage rapide** : courtes rafales de 0,3–0,6 s pour les moments de fun
  (marché, fête, sport), toujours sur la musique.
- **Freeze frame + texte** : pour présenter une personne ou souligner une situation absurde.

## Transitions
Préférer les transitions « dans le plan » : whip pan filmé, passage devant un objet, match cut,
son en avance. Les transitions Resolve (fondu, zoom transition) sont rares, réservées aux
changements de jour/lieu majeurs, et appliquées à la main (l'API ne les pose pas) — les signaler
par un marqueur violet.

## Titres et textes
Typographie moderne sans-serif grasse pour les gags, plus fine et espacée pour les titres de lieu.
2 polices max dans toute la vidéo, mêmes couleurs que l'étalonnage (blanc cassé + 1 couleur
d'accent). Animation courte (≤ 10 images d'entrée, ≤ 8 de sortie), toujours dans la zone de
sécurité titre (~90 % de l'image). Détails : `titres-sous-titres-fusion.md`.

## Couleur
Une base naturelle et propre pour les peaux, un look de voyage cohérent par séquence (chaud au
coucher de soleil, plus froid et contrasté en montagne…), jamais de saut de couleur entre deux
plans d'une même scène. Détails : `etalonnage-dji-looks-lab.md`.

## Son
La voix est reine dans le régime humour ; la musique est reine dans le régime voyage. Bruitages
nets mais pas assourdissants. Ambiances réelles conservées dessous pour l'immersion. Détails :
`audio-musique-bruitages.md`.

## Références analysées

_Aucune pour l'instant._ Après chaque analyse (voir `analyse-references.md`), ajouter ici :
référence (titre / fichier), passages réellement examinés (timecodes), observations mesurées,
observations visuelles, ce qu'on **adopte** (traduit en règle originale, pas une copie), ce qu'on
**rejette**.
