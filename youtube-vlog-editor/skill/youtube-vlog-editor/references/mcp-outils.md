# Carte du MCP resolve-bridge (BEMBOOMER/resolve-mcp-bridge)

Analysé sur le commit `adb82db` (15/07/2026). Serveur Python FastMCP (stdio) qui pilote l'API de
scripting officielle de Resolve. Validé par son auteur sur **Resolve 21.0 Studio (macOS)**, annoncé
compatible Free. Outils exposés sous `mcp__resolve-bridge__<nom>`.

Légende des recettes : ✅ outil du MCP validé par l'auteur · 🟡 API Resolve documentée, pas encore
validée sur la machine de l'utilisateur (tester sur 1 item, vérifier, puis mettre à jour ce
fichier) · ❌ impossible via l'API (manuel).

## Les 19 outils

| Outil | Usage dans ce skill | Limites connues |
|---|---|---|
| `get_project_info` | Démarrage : version, Studio/Free, fps, résolution, timeline courante | — |
| `list_media` | Inventaire des rushs (durée, fps, résolution, chemin) | Lecture seule |
| `get_timeline_items` | Lire la timeline de l'utilisateur ; vérifier chaque étape | Secondes relatives au début de timeline |
| `transcribe_clip` | Dérushage (whisper.cpp local, mots horodatés, cache) | Dérive possible de plusieurs secondes sur longs silences : re-mesurer les points de coupe sur une fenêtre courte |
| `detect_silences` | Candidats de coupe | Seuil à ajuster au bruit (vent, ville) |
| `build_edit` | **Crée une NOUVELLE timeline** à partir de segments → rough cut | Ajoute seulement sur V1/A1, à la suite ; refuse un nom existant (bien) ; hérite des réglages projet |
| `set_transforms` | Zooms fixes / recadrage par item (ZoomX/Y, Pan, Tilt) | Pas d'images clés (zoom animé → Fusion) ; index 1-based par piste |
| `add_subtitles_srt` | Sous-titres sur la piste native | Style du sous-titre : Inspector, à la main |
| `make_srt_from_transcript` | SRT depuis une transcription ; `segments` = remappage sur un seul clip source | Multi-clips : transcrire plutôt un rendu de contrôle de la timeline |
| `add_text_plus` | Titres/callouts Text+ stylés à une position et une durée, sans écraser (timelines imbriquées dans le bin `MCP Titles`) | Refuse les chevauchements sur la piste ; animation → Fusion dans la timeline titre |
| `create_subtitles_from_audio` | Ne pas utiliser | Renvoie False en pratique |
| `render_still` | Vérifier une image (PNG) | Les stills ne montrent pas les sous-titres |
| `render_timeline` | Rendus de contrôle et export | Ne règle que format/codec/dossier/nom : le reste vient des réglages Deliver (voir export) ; ne vide pas la file |
| `get_render_status` | Suivi d'un rendu non bloquant | — |
| `add_markers` | Documenter les décisions | Un marqueur par image |
| `delete_timeline` | Seulement tes versions intermédiaires, avec accord | Irréversible |
| `set_playhead` | Positionner la tête de lecture (`HH:MM:SS:FF`, timecode absolu, souvent 01:00:00:00 au départ) | — |
| `open_page` | Montrer la page en cours à l'utilisateur (edit, color, fairlight…) | — |
| `execute_resolve_code` | **Tout le reste** : Python sur l'API live ; `resolve`, `project`, `media_pool`, `timeline` préchargés ; `print()` capturé, variable `result` renvoyée | Aucun garde-fou : relis ton code, jamais de suppression de clips/rushs |

## Pièges du dépôt (vérifiés dans le code)

- `pip install "mcp[cli]"` installe désormais **mcp 2.x**, qui casse le serveur
  (`mcp.server.fastmcp` n'existe plus). Installer **`"mcp[cli]<2"`**.
- `scripts/base_layer.py` utilise `audioop` (`beats_in`) : **Python 3.10–3.12 uniquement**
  (retiré en 3.13).
- `base_layer.build()` **supprime** une timeline du même nom et force du vertical 1080x1920 →
  ne jamais l'utiliser. `base_layer.render()` et `qa_report()` sans `mp4=` appellent
  `DeleteAllRenderJobs()` → interdit (voir SKILL.md règle 7).
- `base_layer` est conçu pour des shorts verticaux néerlandais (`max_chars=18`, `BRANDFIX`) :
  n'en réutiliser que les fonctions neutres : `place_audio`, `music_bed`, `sfx_at`, `beats_in`,
  `quantize_cuts`, `silences_in`, `tighten`, `qa_report(mp4=...)`, `fx_index`.
- `scripts/validate.py` ouvre/crée un projet jetable `resolve-bridge-validation` (le projet courant
  est fermé) et utilise la voix macOS néerlandaise `Xander`.
- `recordFrame` d'`AppendToTimeline` est **absolu** : début de timeline = souvent 01:00:00:00 →
  `timeline.GetStartFrame() + secondes * fps`.

Appeler `base_layer` (depuis Bash, pas via le MCP) :

```sh
cd "$RESOLVE_BRIDGE_REPO" && PYTHONPATH=src:scripts ./.venv/bin/python - <<'EOF'
import base_layer as bl
print(bl.beats_in("/chemin/musique.wav"))
EOF
```
`$RESOLVE_BRIDGE_REPO` = chemin d'installation noté dans `mon-setup.md`
(par défaut `~/Developer/resolve-mcp-bridge`).

## Recettes `execute_resolve_code`

Toujours : 1) lire l'état avant, 2) agir sur la **copie** de timeline, 3) relire après et renvoyer
`result`, 4) en cas d'échec, noter le message dans le rapport.

### Dupliquer la timeline de l'utilisateur 🟡
```python
src = project.GetCurrentTimeline()          # ou chercher par nom
new = src.DuplicateTimeline(src.GetName() + " — YVE v01")
project.SetCurrentTimeline(new)
result = {"copy": new.GetName() if new else None, "source": src.GetName()}
```
Si `DuplicateTimeline` n'existe pas dans la version : reconstruire via `build_edit` à partir de
`get_timeline_items` (source_file + source_start_frame + durée).

### Passer la copie en 4K UHD 16:9 sans toucher au projet 🟡
Ne pas changer les réglages du **projet** (les timelines qui en héritent changeraient aussi).
```python
tl = project.GetCurrentTimeline()
assert "YVE" in tl.GetName()
ok = [tl.SetSetting("useCustomSettings", "1"),
      tl.SetSetting("timelineResolutionWidth", "3840"),
      tl.SetSetting("timelineResolutionHeight", "2160")]
result = {"ok": ok, "res": (tl.GetSetting("timelineResolutionWidth"), tl.GetSetting("timelineResolutionHeight")),
          "fps": tl.GetSetting("timelineFrameRate")}
```
La cadence d'une timeline ne peut plus changer une fois des clips posés : si la cadence projet
n'est pas celle voulue, le signaler avant `build_edit`.

### Poser un plan (B-roll) sur V2 à une position précise ✅ (même mécanisme que `place_audio`)
```python
fps = float(timeline.GetSetting("timelineFrameRate"))
clip = next(c for c in media_pool.GetRootFolder().GetClipList() if c.GetName() == "DJI_0042.MP4")
# (chercher récursivement dans les sous-dossiers si besoin)
while timeline.GetTrackCount("video") < 2:
    timeline.AddTrack("video")
rec = timeline.GetStartFrame() + int(round(12.5 * fps))          # 12,5 s dans la timeline
src_fps = float(clip.GetClipProperty("FPS"))
r = media_pool.AppendToTimeline([{"mediaPoolItem": clip, "startFrame": int(3.0*src_fps),
      "endFrame": int(7.0*src_fps), "trackIndex": 2, "recordFrame": rec, "mediaType": 1}])
result = bool(r and r[0])
```
`mediaType: 1` = image seule (la voix de V1 continue), `2` = son seul. Vérifier ensuite avec
`get_timeline_items` que l'item commence bien à 12,5 s.

### J-cut / L-cut 🟡
Construire V1 en image seule (`mediaType: 1`) et l'audio sur A1 en son seul (`mediaType: 2`)
avec un décalage de 0,3–1,5 s. Plus lourd : réservé aux transitions entre séquences.

### Couleur de clip / repères visuels ✅
`item.SetClipColor("Orange")` pour signaler à l'utilisateur les plans à retoucher à la main.

### Étalonnage, Fusion, rendu
Voir `etalonnage-dji-looks-lab.md`, `titres-sous-titres-fusion.md`, `export-youtube-4k.md`.

### Explorer ce que la version de Resolve expose
```python
it = timeline.GetItemListInTrack("video", 1)[0]
result = sorted(n for n in dir(it) if not n.startswith("_"))
```
Utile pour savoir si `GetNodeGraph`, `AddVersion`, `SetLUT`… existent avant de s'en servir.

## Impossible via l'API (à lister dans le rapport) ❌

Transitions Resolve (dissolve, etc.), images clés de l'Inspector (zoom/position animés hors Fusion),
changement de vitesse / speed ramps, style des sous-titres et burn-in (réglage Deliver), effets
Fairlight (Voice Isolation, EQ, compresseur, normalisation), automation de volume, ajout de nœuds
dans le Color page (on applique un grade DRX préparé à la place), stabilisation.
Si une version future de Resolve en expose une partie, vérifier via `dir()` et mettre ce fichier
à jour.
