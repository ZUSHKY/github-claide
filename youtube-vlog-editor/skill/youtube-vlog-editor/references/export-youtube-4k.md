# Export YouTube 4K UHD 16:9

Seulement sur demande explicite de l'utilisateur. Destination : dossier indiqué dans
`mon-setup.md` (jamais écraser un fichier existant : nom unique `<titre>_YT4K_v01.mp4`).

## 1. Pré-contrôles
- Timeline = la copie finale (`… — YVE vNN`), 3840x2160, cadence des rushs principaux.
- QA (SKILL.md phase 9) passé ou écarts signalés.
- Sous-titres : par défaut **pas** de burn-in (SRT envoyé séparément sur YouTube). Burn-in
  seulement si demandé — c'est un réglage Deliver manuel ❌ que le rendu API hérite.

## 2. Réglages cibles (SDR Rec.709)
| Paramètre | Valeur |
|---|---|
| Format / codec | MP4, H.264 (ou H.265 si l'utilisateur le préfère et que sa version l'accepte) |
| Résolution | 3840 x 2160 |
| Cadence | identique à la timeline (24/25/30/50/60) |
| Débit vidéo | ≥ recommandations YouTube SDR 2160p : 35–45 Mb/s à 24–30 i/s, 53–68 Mb/s à 48–60 i/s ; viser plus (≈ 80–100 Mb/s) pour garder de la marge au ré-encodage YouTube |
| Audio | AAC, 48 kHz, stéréo, débit le plus haut proposé |
| Niveau | -14 LUFS intégrés, true peak ≤ -1 dBTP (voir audio) |

## 3. Lancer le rendu (sans toucher aux jobs existants) 🟡
```python
import os
tl = project.GetCurrentTimeline()
assert "YVE" in tl.GetName()
resolve.OpenPage("deliver")
presets = project.GetRenderPresetList() or []
ok_fmt = project.SetCurrentRenderFormatAndCodec("mp4", "H264")
ok_set = project.SetRenderSettings({
    "SelectAllFrames": True, "ExportVideo": True, "ExportAudio": True,
    "TargetDir": os.path.expanduser(OUT_DIR), "CustomName": NAME,
    "FormatWidth": 3840, "FormatHeight": 2160,
    "FrameRate": float(tl.GetSetting("timelineFrameRate")),
    "VideoQuality": 90000,          # kb/s ; si refusé : "Best"
    "AudioSampleRate": 48000,
})
job = project.AddRenderJob()
started = project.StartRendering(job) if job else False
result = {"presets": presets, "fmt": ok_fmt, "settings": ok_set, "job": job, "started": started}
```
Puis `get_render_status(job_id=...)` jusqu'à `Complete`. Si `SetRenderSettings` refuse une clé,
recommencer sans elle et le noter. Alternative : `project.LoadRenderPreset("<preset YouTube 2160p>")`
si un preset de ce nom existe dans `presets`, puis seulement `TargetDir`/`CustomName`.
`render_timeline(out_dir=..., custom_name=...)` convient aussi, mais il ne règle pas résolution
ni débit : ce sont alors les réglages Deliver courants qui s'appliquent.

## 4. Contrôle du fichier (obligatoire)
```sh
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,bit_rate,sample_rate,channels \
  -show_entries format=duration,bit_rate -of default=nw=1 "<fichier>"
ffmpeg -i "<fichier>" -af ebur128=peak=true -f null - 2>&1 | tail -12
```
Vérifier : 3840x2160, cadence = timeline, durée = timeline (± 1 image), audio 48 kHz stéréo,
loudness dans la cible, quelques images extraites (début, titres, fin) correctes.
Écart → corriger et ré-exporter en `v02` (ne pas écraser).

## 5. Livrables YouTube (proposés avec l'export)
- Fichier vidéo + SRT final.
- Chapitres depuis les marqueurs bleus de séquence : liste `00:00 Intro`, `01:12 …` (le premier
  à 00:00, au moins 3 chapitres de 10 s minimum).
- 3–5 images candidates pour la miniature (`render_still` sur les moments forts).
- Liste des musiques/bruitages utilisés avec leur licence.
