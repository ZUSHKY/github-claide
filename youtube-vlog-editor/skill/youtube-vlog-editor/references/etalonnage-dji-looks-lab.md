# Étalonnage des rushs DJI avec les LUTs The Looks Lab

Légende : ✅ validé · 🟡 API documentée, à valider sur la machine · ❌ manuel.
Ce que contiennent exactement les packs The Looks Lab de l'utilisateur (noms, profil d'entrée
attendu) **n'est pas connu du skill** : il est noté dans `mon-setup.md` après lecture des fichiers
et de la documentation des packs. Ne jamais supposer.

## 1. Vérifier la gestion des couleurs du projet 🟡
```python
result = {k: project.GetSetting(k) for k in ("colorScienceMode", "colorSpaceInput",
          "colorSpaceTimeline", "colorSpaceOutput", "timelineWorkingLuminance")}
```
- `davinciYRGB` (non managé) : workflow LUT classique ci-dessous.
- Color managed (RCM / ACES) : une LUT log→Rec.709 en plus de la gestion de couleurs ferait une
  double conversion → s'arrêter, expliquer, demander comment l'utilisateur travaille.
- Ne pas changer ces réglages projet sans demande explicite.

## 2. Identifier le profil de chaque rush (jamais deviner)
Sources, dans l'ordre : `mon-setup.md` (caméra → profil habituel), métadonnées (`ffprobe` :
`color_transfer` = `arib-std-b67` → HLG ; `pix_fmt` 10 bits = D-Log M, D-Log ou HLG probables ;
souvent vide chez DJI), mesure de contraste (`signalstats` : YLOW élevé et YHIGH bas, image
grise et peu saturée → log probable), vérification visuelle d'un `render_still`. En cas de doute :
demander. Profils DJI courants : **D-Log M** (Mini 4 Pro, Air 3/3S, Osmo Pocket 3, Osmo Action
4/5 Pro… selon modèles), **D-Log** (Mavic 3 caméra principale, Inspire), **HLG**, **Normal**
(Rec.709, déjà « étalonné »).

## 3. Chaîne de nœuds cible
| Nœud | Rôle | Via API |
|---|---|---|
| 1 Balance / Expo | Ajuster blancs et exposition avant conversion | CDL 🟡 ou manuel |
| 2 Conversion | LUT DJI log → Rec.709 (ou CST si la version le propose) | `SetLUT` 🟡 |
| 3 Look | LUT créative The Looks Lab | `SetLUT` 🟡 |
| 4 Peaux | Protection / correction des tons chair | ❌ manuel (qualifier) |
| 5 Finition | Vignette, grain, softness | ❌ manuel ou dans le DRX |
Règle : si la LUT The Looks Lab est « tout-en-un » (elle attend directement du D-Log M), elle
**remplace** la conversion du nœud 2 : jamais deux conversions log→709 à la suite. Les rushs en
Normal/Rec.709 ne reçoivent pas de LUT de conversion, seulement le look (en version douce si le
pack en propose une).

L'API ne crée pas de nœuds ❌. Deux méthodes :
- **A (recommandée)** : l'utilisateur prépare une fois un grade modèle à 5 nœuds (vides), le
  sauvegarde en still et l'exporte en `.drx` (chemin dans `mon-setup.md`). Le skill l'applique
  puis pose les LUTs sur les nœuds 2 et 3.
- **B (sans DRX)** : un seul nœud → une seule LUT, donc uniquement une LUT tout-en-un adaptée au
  profil.

## 4. Appliquer (sur la copie de timeline uniquement) 🟡
```python
import os
LUTS = "/Library/Application Support/Blackmagic Design/DaVinci Resolve/LUT"
CONV = "<sous-dossier>/<conversion D-Log M vers Rec709>.cube"      # depuis mon-setup.md
LOOK = "<sous-dossier The Looks Lab>/<look>.cube"                   # depuis mon-setup.md
DRX  = "<chemin du modèle .drx>"                                     # depuis mon-setup.md
assert "YVE" in timeline.GetName()
project.RefreshLUTList()
report = []
for idx, it in enumerate(timeline.GetItemListInTrack("video", 1) or [], 1):
    if it.GetName() not in TARGETS:        # liste des rushs D-Log M de cette séquence
        continue
    it.AddVersion("YVE", 0)                # version locale : l'original reste intact
    it.LoadVersionByName("YVE", 0)
    g = it.GetNodeGraph() if hasattr(it, "GetNodeGraph") else None
    ok_drx = g.ApplyGradeFromDRX(DRX, 0) if (g and DRX) else None
    tgt = g or it
    ok2 = tgt.SetLUT(2, os.path.join(LUTS, CONV))
    ok3 = tgt.SetLUT(3, os.path.join(LUTS, LOOK))
    report.append({"idx": idx, "name": it.GetName(), "drx": ok_drx, "conv": ok2, "look": ok3,
                   "nodes": g.GetNumNodes() if g else None})
result = report
```
Si `GetNodeGraph`/`ApplyGradeFromDRX` n'existent pas dans la version : `timeline.ApplyGradeFromDRX(DRX, 0, [items])`
puis `it.SetLUT(n, chemin)`. Tout `False` = à signaler (chemin de LUT, nœud inexistant…).
Les LUTs doivent déjà être installées dans le dossier LUT de Resolve (par l'utilisateur) ; le skill
ne copie rien dans les dossiers système sans accord.

## 5. Ajustements fins
- Exposition/balance légères via CDL sur le nœud 1 🟡 :
  `it.SetCDL({"NodeIndex": "1", "Slope": "1.04 1.0 0.97", "Offset": "0 0 0", "Power": "1 1 1", "Saturation": "1"})`
  — uniquement après mesure (`signalstats` sur un still) et vérification visuelle.
- Intensité du look (Key Output Gain), qualifieurs, masques, raccords plan à plan fins : ❌ manuel,
  listés par plan dans le rapport (avec timecode) + couleur de clip orange sur l'item.
- Les copies de grade entre plans d'une même scène sont possibles en réappliquant le DRX + LUTs.

## 6. Vérification (obligatoire)
- `render_still` sur 1 plan par scène + chaque plan avec visage : peaux naturelles, ciels non
  cramés, noirs non bouchés, pas de dominante.
- Mesure : `ffmpeg -i still.png -vf signalstats,metadata=print -f null -` → YLOW/YHIGH (clipping),
  SATAVG ; comparer les plans d'une même scène (écarts importants = raccord à revoir).
- Montrer 2–3 stills avant/après à l'utilisateur dès la première séquence (épreuve de style)
  avant de généraliser à toute la vidéo.
