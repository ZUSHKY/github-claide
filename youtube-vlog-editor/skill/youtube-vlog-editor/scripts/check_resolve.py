#!/usr/bin/env python3
"""Test de communication LECTURE SEULE avec DaVinci Resolve via le code du MCP resolve-bridge.

Ne crée, ne modifie et ne supprime rien : se connecte, lit la version, le projet courant,
les timelines et la gestion des couleurs, puis vérifie quelques méthodes de l'API utilisées
par le skill youtube-vlog-editor.

Usage : PYTHONPATH=<repo>/src <repo>/.venv/bin/python check_resolve.py
"""

import json
import sys

try:
    from resolve_bridge import resolve_api as ra
except ImportError as e:
    sys.exit(f"Impossible d'importer resolve_bridge ({e}). Lancer avec PYTHONPATH=<repo>/src.")

out = {}
try:
    resolve = ra.get_resolve()
except ra.ResolveError as e:
    print(json.dumps({"connexion": False, "message": str(e)}, ensure_ascii=False, indent=2))
    sys.exit(1)

out["connexion"] = True
out["produit"] = resolve.GetProductName() if hasattr(resolve, "GetProductName") else None
out["version"] = resolve.GetVersionString()
out["studio"] = ra.is_studio(resolve)
pm = resolve.GetProjectManager()
project = pm.GetCurrentProject()
if project is None:
    out["projet"] = None
    out["note"] = "Aucun projet ouvert : ouvre un projet pour un test complet."
else:
    out["projet"] = project.GetName()
    out["timelines"] = [project.GetTimelineByIndex(i).GetName()
                        for i in range(1, int(project.GetTimelineCount()) + 1)]
    tl = project.GetCurrentTimeline()
    out["timeline_courante"] = tl.GetName() if tl else None
    out["reglages"] = {k: project.GetSetting(k) for k in (
        "timelineFrameRate", "timelineResolutionWidth", "timelineResolutionHeight",
        "colorScienceMode", "colorSpaceTimeline", "colorSpaceOutput")}
    out["presets_rendu"] = project.GetRenderPresetList() if hasattr(project, "GetRenderPresetList") else None
    if tl:
        out["methodes_timeline"] = {m: hasattr(tl, m) for m in (
            "DuplicateTimeline", "InsertFusionTitleIntoTimeline", "ApplyGradeFromDRX",
            "AddMarker", "GetStartTimecode", "CreateSubtitlesFromAudio")}
        items = tl.GetItemListInTrack("video", 1) or []
        if items:
            it = items[0]
            out["methodes_item"] = {m: hasattr(it, m) for m in (
                "SetProperty", "AddFusionComp", "GetNodeGraph", "SetLUT", "SetCDL",
                "AddVersion", "LoadVersionByName", "SetClipColor")}
print(json.dumps(out, ensure_ascii=False, indent=2))
