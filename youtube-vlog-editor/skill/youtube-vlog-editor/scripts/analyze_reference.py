#!/usr/bin/env python3
"""Analyse technique d'une vidéo de référence (fichier local) pour youtube-vlog-editor.

Mesure ce qui est mesurable sans interprétation :
  - plans : détection de changements de scène (ffmpeg scdet/select), durée de chaque plan,
    cadence (coupes/minute), médiane, plans les plus longs/courts ;
  - audio : loudness intégrée (EBU R128), LRA, true peak, silences ;
  - image : luminance/saturation moyennes échantillonnées (signalstats) ;
  - visuels : planches-contacts (1 image par plan) + images clés à regarder ensuite.

Ce script NE voit PAS : les bruitages précis, les effets Fusion, l'intention narrative.
Ces éléments se déduisent ensuite en regardant les planches et en écoutant des extraits —
et uniquement pour les passages réellement examinés.

Usage :
  python3 analyze_reference.py <video> [--out DIR] [--scene 0.30] [--max-sec 0]
  --max-sec N : n'analyse que les N premières secondes (0 = tout).
Sortie : DIR/report.md, DIR/report.json, DIR/sheet_XX.jpg, DIR/shots/shot_XXX.jpg
Dépendances : ffmpeg + ffprobe (brew install ffmpeg). Aucune dépendance Python.
"""

import argparse
import json
import math
import os
import re
import statistics
import subprocess
import sys


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def probe(path):
    out = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format",
               "-show_streams", path])
    if out.returncode != 0:
        sys.exit(f"ffprobe a échoué : {out.stderr[-400:]}")
    data = json.loads(out.stdout)
    v = next((s for s in data["streams"] if s.get("codec_type") == "video"), {})
    a = next((s for s in data["streams"] if s.get("codec_type") == "audio"), None)
    num, den = (v.get("avg_frame_rate") or "0/1").split("/")
    fps = float(num) / float(den) if float(den) else 0.0
    return {
        "duration": float(data["format"].get("duration", 0)),
        "width": v.get("width"), "height": v.get("height"), "fps": round(fps, 3),
        "vcodec": v.get("codec_name"), "pix_fmt": v.get("pix_fmt"),
        "color_transfer": v.get("color_transfer"), "color_primaries": v.get("color_primaries"),
        "has_audio": a is not None, "acodec": a.get("codec_name") if a else None,
    }


def scene_cuts(path, threshold, max_sec):
    cmd = ["ffmpeg", "-hide_banner", "-nostats"]
    if max_sec:
        cmd += ["-t", str(max_sec)]
    cmd += ["-i", path, "-an", "-vf",
            f"scale=320:-2,select='gt(scene,{threshold})',showinfo", "-f", "null", "-"]
    out = run(cmd)
    return [float(m) for m in re.findall(r"pts_time:([0-9.]+)", out.stderr)]


def loudness(path, max_sec):
    cmd = ["ffmpeg", "-hide_banner", "-nostats"]
    if max_sec:
        cmd += ["-t", str(max_sec)]
    cmd += ["-i", path, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]
    err = run(cmd).stderr
    summary = err[err.rfind("Summary:"):] if "Summary:" in err else ""
    def grab(label):
        m = re.search(label + r":\s+(-?[0-9.]+)", summary)
        return float(m.group(1)) if m else None
    return {"integrated_lufs": grab("I"), "lra_lu": grab("LRA"), "true_peak_dbfs": grab("Peak")}


def silences(path, max_sec, noise_db=-35, min_d=0.6):
    cmd = ["ffmpeg", "-hide_banner", "-nostats"]
    if max_sec:
        cmd += ["-t", str(max_sec)]
    cmd += ["-i", path, "-vn", "-af", f"silencedetect=noise={noise_db}dB:d={min_d}",
            "-f", "null", "-"]
    err = run(cmd).stderr
    starts = [float(x) for x in re.findall(r"silence_start: (-?[0-9.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", err)]
    return [{"start": round(s, 2), "end": round(e, 2)} for s, e in zip(starts, ends)]


def image_stats(path, duration, samples=24):
    """Luminance (YAVG, 0-255 en 8 bits) et saturation (SATAVG) sur des images échantillonnées."""
    rows = []
    for i in range(samples):
        t = duration * (i + 0.5) / samples
        out = run(["ffmpeg", "-hide_banner", "-nostats", "-ss", f"{t:.2f}", "-i", path,
                   "-frames:v", "1", "-vf", "scale=320:-2,signalstats,metadata=print",
                   "-f", "null", "-"])
        y = re.search(r"lavfi\.signalstats\.YAVG=([0-9.]+)", out.stderr)
        s = re.search(r"lavfi\.signalstats\.SATAVG=([0-9.]+)", out.stderr)
        lo = re.search(r"lavfi\.signalstats\.YLOW=([0-9.]+)", out.stderr)
        hi = re.search(r"lavfi\.signalstats\.YHIGH=([0-9.]+)", out.stderr)
        if y and s:
            rows.append({"t": round(t, 2), "yavg": float(y.group(1)), "satavg": float(s.group(1)),
                         "ylow": float(lo.group(1)) if lo else None,
                         "yhigh": float(hi.group(1)) if hi else None})
    return rows


def grab_frames(path, times, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    files = []
    for i, t in enumerate(times):
        f = os.path.join(out_dir, f"shot_{i:03d}.jpg")
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1",
             "-vf", "scale=480:-2", "-q:v", "4", f])
        if os.path.isfile(f):
            files.append(f)
    return files


def contact_sheets(frames, out_dir, per_sheet=20, cols=5):
    sheets = []
    for n in range(0, len(frames), per_sheet):
        chunk = frames[n:n + per_sheet]
        listfile = os.path.join(out_dir, f"_list_{n}.txt")
        with open(listfile, "w") as f:
            for fr in chunk:
                f.write(f"file '{os.path.abspath(fr)}'\n")
        rows = math.ceil(len(chunk) / cols)
        sheet = os.path.join(out_dir, f"sheet_{n // per_sheet:02d}.jpg")
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listfile,
             "-vf", f"scale=384:-2,tile={cols}x{rows}:padding=4:margin=4", "-frames:v", "1",
             "-q:v", "4", sheet])
        os.remove(listfile)
        if os.path.isfile(sheet):
            sheets.append(sheet)
    return sheets


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out", default="")
    ap.add_argument("--scene", type=float, default=0.30)
    ap.add_argument("--max-sec", type=float, default=0)
    args = ap.parse_args()

    path = os.path.abspath(os.path.expanduser(args.video))
    if not os.path.isfile(path):
        sys.exit(f"Fichier introuvable : {path}")
    base = re.sub(r"[^A-Za-z0-9._-]+", "_", os.path.splitext(os.path.basename(path))[0])
    out_dir = os.path.abspath(args.out or os.path.join(
        os.path.expanduser("~/.cache/youtube-vlog-editor/references"), base))
    os.makedirs(out_dir, exist_ok=True)

    info = probe(path)
    analysed = min(info["duration"], args.max_sec) if args.max_sec else info["duration"]
    cuts = [c for c in scene_cuts(path, args.scene, args.max_sec) if 0.05 < c < analysed - 0.05]
    bounds = [0.0] + cuts + [analysed]
    shots = [{"index": i + 1, "start": round(bounds[i], 3), "end": round(bounds[i + 1], 3),
              "dur": round(bounds[i + 1] - bounds[i], 3)} for i in range(len(bounds) - 1)]
    durs = [s["dur"] for s in shots] or [analysed]
    stats = {
        "analysed_sec": round(analysed, 2),
        "shots": len(shots),
        "cuts_per_min": round(len(cuts) / (analysed / 60), 1) if analysed else None,
        "shot_mean_sec": round(statistics.mean(durs), 2),
        "shot_median_sec": round(statistics.median(durs), 2),
        "shot_min_sec": round(min(durs), 2), "shot_max_sec": round(max(durs), 2),
        "pct_shots_under_1s": round(100 * sum(d < 1 for d in durs) / len(durs), 1),
        "pct_shots_over_4s": round(100 * sum(d > 4 for d in durs) / len(durs), 1),
    }
    # cadence par tranche de 30 s : montre où le montage accélère / respire
    pace = []
    for w in range(0, int(math.ceil(analysed / 30))):
        a, b = w * 30, min((w + 1) * 30, analysed)
        n = sum(a <= c < b for c in cuts)
        pace.append({"window": f"{a:.0f}-{b:.0f}s", "cuts": n,
                     "cuts_per_min": round(n / ((b - a) / 60), 1) if b > a else 0})

    audio = loudness(path, args.max_sec) if info["has_audio"] else {}
    sil = silences(path, args.max_sec) if info["has_audio"] else []
    img = image_stats(path, analysed)
    mid_times = [(s["start"] + s["end"]) / 2 for s in shots]
    frames = grab_frames(path, mid_times, os.path.join(out_dir, "shots"))
    sheets = contact_sheets(frames, out_dir)

    report = {"source": path, "info": info, "stats": stats, "pace_30s": pace,
              "audio": audio, "silences": sil, "image_samples": img,
              "shots": shots, "contact_sheets": sheets,
              "scene_threshold": args.scene,
              "limits": ["La détection de scène rate les fondus lents et compte parfois les "
                         "flashs/whip pans comme des coupes : vérifier sur les planches.",
                         "Aucune mesure ici des bruitages, des effets ou de l'intention : "
                         "à observer en regardant les planches et en écoutant les extraits."]}
    with open(os.path.join(out_dir, "report.json"), "w") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    yv = [r["yavg"] for r in img]
    sv = [r["satavg"] for r in img]
    md = [f"# Analyse technique — {os.path.basename(path)}", "",
          f"- Format : {info['width']}x{info['height']} @ {info['fps']} fps, {info['vcodec']}, "
          f"transfert {info['color_transfer']}",
          f"- Durée analysée : {stats['analysed_sec']} s sur {round(info['duration'], 1)} s",
          f"- Plans : {stats['shots']} · {stats['cuts_per_min']} coupes/min · durée moyenne "
          f"{stats['shot_mean_sec']} s · médiane {stats['shot_median_sec']} s "
          f"(min {stats['shot_min_sec']} / max {stats['shot_max_sec']})",
          f"- Plans < 1 s : {stats['pct_shots_under_1s']} % · plans > 4 s : {stats['pct_shots_over_4s']} %",
          f"- Audio : {audio.get('integrated_lufs')} LUFS intégré, LRA {audio.get('lra_lu')} LU, "
          f"true peak {audio.get('true_peak_dbfs')} dBFS · {len(sil)} silences > 0,6 s",
          (f"- Image : luminance moyenne {round(statistics.mean(yv), 1)}/255, saturation moyenne "
           f"{round(statistics.mean(sv), 1)} (échantillons : {len(img)})") if img else "- Image : n/a",
          "", "## Cadence par tranche de 30 s", ""]
    md += [f"- {p['window']} : {p['cuts']} coupes ({p['cuts_per_min']}/min)" for p in pace]
    md += ["", "## Planches-contacts (1 image au milieu de chaque plan, dans l'ordre)", ""]
    md += [f"- {s}" for s in sheets]
    md += ["", "## Limites", ""] + [f"- {l}" for l in report["limits"]]
    with open(os.path.join(out_dir, "report.md"), "w") as f:
        f.write("\n".join(md) + "\n")
    print(os.path.join(out_dir, "report.md"))


if __name__ == "__main__":
    main()
