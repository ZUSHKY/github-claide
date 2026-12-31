# Titres animés, sous-titres, effets Fusion

Légende : ✅ validé par l'auteur du MCP · 🟡 API documentée, à valider sur la machine (tester sur 1
item, `render_still` avant/après, puis mettre à jour ce fichier) · ❌ manuel.

## Pistes
V1 = montage principal · V2 = B-roll / plans par-dessus · V3 = titres et textes-gags ·
V4 = overlays ponctuels (flèches, cadres). Sous-titres : piste de sous-titres native.

## Titres Text+ ✅ (`add_text_plus`)
```json
{"items": [{"text": "LISBONNE", "start_sec": 42.0, "duration_sec": 3.0,
            "style": {"Font": "Montserrat", "Style": "Bold", "Size": 0.09,
                      "CharacterSpacing": 1.15}}],
 "video_track": 3}
```
- Chaque titre vit dans une timeline d'aide du bin `MCP Titles`, imbriquée sur la piste demandée :
  rien n'est écrasé, chevauchement refusé (choisir un autre `start_sec` ou une autre piste).
- Clés de style = entrées de l'outil Text+ (`Font`, `Style`, `Size`, `CharacterSpacing`,
  `Red1`/`Green1`/`Blue1` pour la couleur, `Center` pour la position). Une police absente de la
  machine retombe sur la police par défaut : vérifier avec `render_still`.
- Polices : utiliser celles listées dans `mon-setup.md` (installées chez l'utilisateur).

### Styles maison (départ, à ajuster avec les retours)
| Usage | Style | Durée | Position |
|---|---|---|---|
| Titre de lieu | Sans-serif fine, capitales espacées, blanc cassé | 2,5–3,5 s | Centre ou tiers bas gauche |
| Texte-gag / réaction | Sans-serif très grasse, 1 couleur d'accent, 1–4 mots | 0,8–1,8 s | Près du visage, sans le couvrir |
| Callout (prix, info) | Grasse moyenne + fond/encadré | 2–3 s | Tiers bas |
| Chapitre | Comme titre de lieu + numéro | 2 s | Centre |

## Animer un titre (entrée/sortie) 🟡
Dans la timeline d'aide du titre (bin `MCP Titles`), sur l'item Text+ :
```python
tl_title = next(project.GetTimelineByIndex(i) for i in range(1, project.GetTimelineCount()+1)
                if project.GetTimelineByIndex(i).GetName() == "_title-XXXX")
item = tl_title.GetItemListInTrack("video", 1)[0]
comp = item.GetFusionCompByIndex(1)
tp = comp.FindToolByID("TextPlus")
t0 = comp.GetAttrs()["COMPN_RenderStart"]
tp.AddModifier("Size", "BezierSpline")
tp.SetInput("Size", 0.0, t0)        # pop d'entrée
tp.SetInput("Size", 0.10, t0 + 4)
tp.SetInput("Size", 0.09, t0 + 7)   # léger rebond
result = "ok"
```
Variante plus riche : modificateur `Follower` sur `StyledText` (animation lettre par lettre),
à régler une première fois à la main puis à enregistrer comme modèle Fusion Title réutilisable.

## Modèles Fusion Titles de l'utilisateur 🟡
`timeline.InsertFusionTitleIntoTimeline("<nom exact du modèle>")` insère un modèle installé
(Edit page > Effects > Titles > Fusion Titles) à la tête de lecture. Pour garder le contrôle
de la position et de la durée, reproduire la méthode de `add_text_plus` : créer une timeline d'aide
dans `MCP Titles`, y insérer le modèle, régler son texte, puis l'imbriquer avec
`AppendToTimeline(... trackIndex, recordFrame ...)`. Les noms de modèles disponibles sont listés
dans `mon-setup.md`.

## Sous-titres ✅
Méthode « synchro par construction » :
1. Timeline finie (coupes figées) → rendu de contrôle `render_timeline` (cache, 1080p suffit).
2. `make_srt_from_transcript(clip=<chemin du rendu>, language="fr", max_chars=42)` : le rendu
   commence à 0 s = début de timeline, donc pas de remappage.
3. Corriger le SRT : noms propres, lieux, chiffres, ponctuation française ; ≤ 42 caractères par
   ligne, 2 lignes max, 1–7 s par sous-titre.
4. `add_subtitles_srt(srt_content, timeline_name=<copie>)`.
5. Écrire le SRT final à côté du projet (`<dossier projet>/subtitles/<timeline>.srt`) pour l'envoi
   sur YouTube (sous-titres CC : meilleure accessibilité, pas de perte de qualité).
6. Style (police, taille, contour) et burn-in : réglages Inspector / Deliver, **manuels** ❌.
   Re-import : supprimer d'abord **ta** piste de sous-titres précédente (`DeleteTrack("subtitle", n)`,
   timeline courante + page Edit ouverte), sinon les sous-titres se doublent.

Sous-titres dynamiques « mot à mot » (style shorts) : seulement si l'utilisateur le demande, en
Text+ sur les passages courts (gags), pas sur toute la vidéo.

## Zooms
- **Zoom fixe / punch-in** ✅ : `set_transforms` `{"index": n, "zoom": 1.3, "tilt": -40}`.
- **Zoom comique animé** 🟡 (Fusion, sur l'item de la copie de timeline) :
```python
items = timeline.GetItemListInTrack("video", 1)
it = items[IDX - 1]
comp = it.AddFusionComp()
mi, mo = comp.FindTool("MediaIn1"), comp.FindTool("MediaOut1")
xf = comp.AddTool("Transform", -32768, -32768)
xf.ConnectInput("Input", mi)
mo.ConnectInput("Input", xf)
t0 = comp.GetAttrs()["COMPN_RenderStart"]
hit = t0 + int(round(OFFSET_SEC * float(timeline.GetSetting("timelineFrameRate"))))
xf.AddModifier("Size", "BezierSpline")
xf.SetInput("Size", 1.0, hit)
xf.SetInput("Size", 1.45, hit + 4)          # 4 images : rapide et drôle
xf.SetInput("Center", {1: 0.5, 2: 0.55}, hit)  # recentrer légèrement sur le visage si besoin
result = {"comps": it.GetFusionCompCount()}
```
  Vérifier par `render_still` à `hit-1` et `hit+6`. Ne pas cumuler avec un zoom Inspector
  (`set_transforms`) sur le même item.
- **Shake d'impact** 🟡 : modificateur `Shake` sur `Center` du Transform, 4–8 images, faible
  amplitude.

## Autres effets Fusion utiles 🟡
- **Freeze frame + texte** : poser le même clip une image seule allongée (ou un `render_still`
  réimporté) + Text+ sur V3.
- **Flou d'arrière-plan sous un titre** : `Blur` entre MediaIn et MediaOut, animé en entrée.
- **Vignette / grain** : plutôt au Color page (nœud du grade DRX), pas en Fusion.
Chaque effet : 1 item test, vérification visuelle, puis généralisation ; sinon rapport ❌.
