# youtube-vlog-editor — Skill Claude Code + MCP DaVinci Resolve (macOS)

Skill personnel pour monter des vlogs YouTube (voyage + humour) dans DaVinci Resolve avec Claude
Code, via le MCP [BEMBOOMER/resolve-mcp-bridge](https://github.com/BEMBOOMER/resolve-mcp-bridge).

```
youtube-vlog-editor/
├── install-macos.sh                 installe MCP + dépendances + skill, puis teste Resolve
└── skill/youtube-vlog-editor/       → copié dans ~/.claude/skills/youtube-vlog-editor/
    ├── SKILL.md                     workflow principal
    ├── references/                  direction artistique, outils MCP, couleur, audio, export,
    │                                analyse de références, mon-setup.md, retours.md
    └── scripts/
        ├── analyze_reference.py     mesures d'une vidéo de référence (ffmpeg)
        └── check_resolve.py         test de communication Resolve, lecture seule
```

## Installation (sur ton Mac)

Prérequis : DaVinci Resolve installé dans `/Applications`, Homebrew, Claude Code.

1. Dans Resolve : **Préférences > Système > Général > External scripting using : Local**, puis
   redémarre Resolve et ouvre un projet.
2. Récupère ce dossier (branche `claude/cool-babbage-elbx8g` du dépôt `zushky/github-claide`) et lance :

```bash
bash youtube-vlog-editor/install-macos.sh
```

Le script :
- liste toutes tes installations de Resolve (ex. Studio 20 et 21) et te fait choisir celle que tu
  utilises ; le MCP est configuré sur sa bibliothèque de scripting (`RESOLVE_SCRIPT_LIB`) et sa
  version est comparée à celle validée par l'auteur (21 Studio). Pour forcer un choix :
  `RESOLVE_APP="/Applications/…/DaVinci Resolve.app" bash install-macos.sh` ;
- installe `python@3.11`, `ffmpeg`, `whisper-cpp` (Homebrew) ;
- clone le MCP dans `~/Developer/resolve-mcp-bridge` au commit analysé (`adb82db`) ;
- crée le venv avec **`mcp[cli]<2`** (la commande du README d'origine installe mcp 2.x, qui casse
  le serveur) ;
- télécharge le modèle whisper (~550 Mo ; `SKIP_MODEL=1` pour sauter) ;
- lance les tests hors ligne du dépôt et vérifie que le serveur expose ses 19 outils ;
- enregistre le serveur dans Claude Code (`claude mcp add resolve-bridge --scope user`) ;
- copie le skill dans `~/.claude/skills/youtube-vlog-editor/` (sauvegarde l'ancienne version et
  ne remplace jamais ton `mon-setup.md` ni ton `retours.md`) ;
- lance `check_resolve.py` : connexion, version, Studio/Free, projet, méthodes API disponibles —
  sans rien modifier.

3. Redémarre Claude Code. Vérifie :
   - `/mcp` → `resolve-bridge` connecté ;
   - `/youtube-vlog-editor` apparaît dans la liste des commandes (le skill est reconnu).

Test d'intégration complet (optionnel, **modifie l'état de Resolve**) : `scripts/validate.py` du
MCP ouvre un projet jetable `resolve-bridge-validation` (enregistre ton projet avant) et utilise
la voix macOS néerlandaise « Xander ». Si cette voix n'est pas installée, crée d'abord le clip de
test avec la voix par défaut :

```bash
mkdir -p ~/.cache/resolve-mcp-bridge/validation && cd ~/.cache/resolve-mcp-bridge/validation && say -o speech.aiff "Bonjour, ceci est un test. [[slnc 1500]] Et on continue avec des coupes, des zooms et des sous-titres." && ffmpeg -y -f lavfi -i testsrc2=size=1280x720:rate=25 -i speech.aiff -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac bridge-test-clip.mp4
```

```bash
cd ~/Developer/resolve-mcp-bridge && ./.venv/bin/python scripts/validate.py
```

Le skill `davinci-edit` fourni avec le MCP n'est **pas** installé : il est écrit pour des shorts
verticaux en néerlandais et entrerait en conflit avec ce skill.

## Utilisation

Ouvre Resolve avec ton projet, lance Claude Code, puis par exemple :

- `/youtube-vlog-editor Lisbonne` → montage complet sur une copie de la timeline « Lisbonne »
- `/youtube-vlog-editor dérushe le dossier Jour 2 et propose une structure`
- « Étalonne la séquence plage avec mes LUTs The Looks Lab »
- « Ajoute musique et bruitages sur la timeline YVE v02 »
- « Analyse cette vidéo de référence : ~/Movies/ref.mp4 »
- « Exporte la v03 pour YouTube en 4K »

La première fois, le skill te pose une série de questions (caméras DJI et profils, LUTs, dossiers
audio autorisés et leurs licences, polices, dossier d'export) et remplit `mon-setup.md`.

## Le faire évoluer

Donne tes retours en langage naturel (« trop de zooms », « musique trop forte », « j'adore ce
look ») : le skill les note, datés, dans `references/retours.md`, qui prime sur le reste, et met à
jour les fichiers concernés. Les recettes marquées 🟡 passent en ✅ ou ❌ après leur premier essai
sur ta machine.
