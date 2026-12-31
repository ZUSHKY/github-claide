#!/usr/bin/env bash
# Installe le MCP resolve-bridge + le skill youtube-vlog-editor sur macOS.
# Usage (depuis ce dossier) :  bash install-macos.sh
# Variables optionnelles : BRIDGE_DIR (défaut ~/Developer/resolve-mcp-bridge), SKIP_MODEL=1
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
BRIDGE_DIR="${BRIDGE_DIR:-$HOME/Developer/resolve-mcp-bridge}"
BRIDGE_REPO="https://github.com/BEMBOOMER/resolve-mcp-bridge"
BRIDGE_COMMIT="adb82db"          # version analysée pour ce skill
MODEL="ggml-large-v3-turbo-q5_0.bin"
SKILL_SRC="$HERE/skill/youtube-vlog-editor"
SKILL_DST="$HOME/.claude/skills/youtube-vlog-editor"
# RESOLVE_APP=<chemin du .app> pour forcer une installation précise de Resolve

say_step() { printf '\n\033[1m== %s ==\033[0m\n' "$1"; }
fail() { printf '\033[31mERREUR : %s\033[0m\n' "$1"; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "ce script est pour macOS."

say_step "1. DaVinci Resolve"
# Plusieurs installations possibles (ex. Studio 20 + 21) : le MCP doit charger la
# bibliothèque de scripting (fusionscript.so) de CELLE que tu utilises.
APPS=()
while IFS= read -r app; do
  [ -f "$app/Contents/Libraries/Fusion/fusionscript.so" ] && APPS+=("$app")
done < <(find /Applications "$HOME/Applications" -maxdepth 3 -type d -iname "*resolve*.app" 2>/dev/null | sort)
[ "${#APPS[@]}" -gt 0 ] || fail "aucune application DaVinci Resolve trouvée dans /Applications (indiquer RESOLVE_APP=<chemin du .app>)."

app_version() { defaults read "$1/Contents/Info" CFBundleShortVersionString 2>/dev/null || echo inconnue; }
echo "Installations trouvées :"
i=1
for app in "${APPS[@]}"; do
  echo "  $i) $app — version $(app_version "$app")"
  i=$((i + 1))
done

if [ -n "${RESOLVE_APP:-}" ]; then
  [ -f "$RESOLVE_APP/Contents/Libraries/Fusion/fusionscript.so" ] || fail "RESOLVE_APP invalide : $RESOLVE_APP"
elif [ "${#APPS[@]}" -eq 1 ]; then
  RESOLVE_APP="${APPS[0]}"
else
  read -r -p "Numéro de l'installation que tu utilises (celle qui fonctionne) : " n
  case "$n" in ''|*[!0-9]*) fail "choix invalide." ;; esac
  [ "$n" -ge 1 ] && [ "$n" -le "${#APPS[@]}" ] || fail "choix invalide."
  RESOLVE_APP="${APPS[$((n - 1))]}"
fi
RV="$(app_version "$RESOLVE_APP")"
RESOLVE_LIB="$RESOLVE_APP/Contents/Libraries/Fusion/fusionscript.so"
export RESOLVE_SCRIPT_LIB="$RESOLVE_LIB"
echo "Utilisée : $RESOLVE_APP (version $RV)"
case "$RV" in
  21.*) echo "OK : même version majeure que celle validée par l'auteur du MCP (21 Studio)." ;;
  19.*|20.*) echo "ATTENTION : version $RV non validée par l'auteur (validé sur 21). L'API de base existe ; le test de l'étape 10 dira ce qui marche." ;;
  *) echo "ATTENTION : version $RV non testée. Continuer, puis vérifier avec le test de l'étape 10." ;;
esac
API_DIR="/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting"
[ -d "$API_DIR/Modules" ] && echo "API de scripting trouvée." || echo "ATTENTION : $API_DIR/Modules absent."
echo "Quand tu lances le test (étape 10), c'est CETTE version de Resolve qui doit être ouverte."

say_step "2. Homebrew : python@3.11, ffmpeg, whisper-cpp"
command -v brew >/dev/null || fail "Homebrew absent : https://brew.sh"
brew install python@3.11 ffmpeg whisper-cpp
PY="$(brew --prefix python@3.11)/bin/python3.11"
[ -x "$PY" ] || fail "python3.11 introuvable après installation."
command -v whisper-cli >/dev/null || fail "whisper-cli introuvable après brew install whisper-cpp."

say_step "3. Code du MCP ($BRIDGE_DIR, commit $BRIDGE_COMMIT)"
if [ -d "$BRIDGE_DIR/.git" ]; then
  git -C "$BRIDGE_DIR" fetch --quiet origin
else
  mkdir -p "$(dirname "$BRIDGE_DIR")"
  git clone --quiet "$BRIDGE_REPO" "$BRIDGE_DIR"
fi
git -C "$BRIDGE_DIR" checkout --quiet "$BRIDGE_COMMIT"

say_step "4. Environnement Python (mcp < 2 : la 2.x casse ce serveur)"
[ -x "$BRIDGE_DIR/.venv/bin/python" ] || "$PY" -m venv "$BRIDGE_DIR/.venv"
"$BRIDGE_DIR/.venv/bin/pip" install --quiet --upgrade pip
"$BRIDGE_DIR/.venv/bin/pip" install --quiet "mcp[cli]<2"
"$BRIDGE_DIR/.venv/bin/python" -c "from mcp.server.fastmcp import FastMCP; print('mcp OK')"

say_step "5. Modèle whisper ($MODEL, ~550 Mo)"
mkdir -p "$BRIDGE_DIR/models"
if [ -f "$BRIDGE_DIR/models/$MODEL" ]; then
  echo "Déjà présent."
elif [ "${SKIP_MODEL:-0}" = "1" ]; then
  echo "Ignoré (SKIP_MODEL=1) : la transcription ne marchera pas sans lui."
else
  curl -L --fail -o "$BRIDGE_DIR/models/$MODEL" \
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/$MODEL"
fi

say_step "6. Tests hors ligne du dépôt (sans Resolve)"
"$BRIDGE_DIR/.venv/bin/python" "$BRIDGE_DIR/scripts/test_helpers.py" | tail -3

say_step "7. Serveur MCP : démarrage + liste des outils"
PYTHONPATH="$BRIDGE_DIR/src" "$BRIDGE_DIR/.venv/bin/python" - <<'EOF'
import asyncio
from resolve_bridge import server as s
tools = asyncio.run(s.mcp.list_tools())
print(f"{len(tools)} outils :", ", ".join(t.name for t in tools))
EOF

say_step "8. Enregistrement dans Claude Code (portée utilisateur)"
if command -v claude >/dev/null; then
  if claude mcp get resolve-bridge >/dev/null 2>&1; then
    echo "resolve-bridge déjà enregistré : remplacé pour pointer vers $RESOLVE_APP."
    claude mcp remove resolve-bridge --scope user >/dev/null 2>&1 || true
  fi
  claude mcp add resolve-bridge --scope user \
    --env "PYTHONPATH=$BRIDGE_DIR/src" \
    --env "RESOLVE_SCRIPT_LIB=$RESOLVE_LIB" \
    -- "$BRIDGE_DIR/.venv/bin/python" "$BRIDGE_DIR/src/resolve_bridge/server.py"
  claude mcp list 2>/dev/null | grep -i resolve || true
else
  echo "CLI 'claude' introuvable : enregistrer à la main (voir README)."
fi

say_step "9. Skill youtube-vlog-editor → $SKILL_DST"
mkdir -p "$HOME/.claude/skills"
for old_bk in "$SKILL_DST".backup-*; do
  [ -d "$old_bk" ] || continue
  mkdir -p "$HOME/.claude/skill-backups"
  mv "$old_bk" "$HOME/.claude/skill-backups/" && echo "Ancienne sauvegarde déplacée hors des skills : $(basename "$old_bk")"
done
if [ -d "$SKILL_DST" ]; then
  # Sauvegarde HORS de ~/.claude/skills : sinon Claude Code y verrait un 2e skill du même nom.
  mkdir -p "$HOME/.claude/skill-backups"
  BK="$HOME/.claude/skill-backups/youtube-vlog-editor-$(date +%Y%m%d-%H%M%S)"
  cp -R "$SKILL_DST" "$BK"
  echo "Ancienne version sauvegardée : $BK"
fi
mkdir -p "$SKILL_DST"
# Les fichiers personnels (mon-setup.md, retours.md) ne sont jamais écrasés s'ils existent.
rsync -a --exclude 'references/mon-setup.md' --exclude 'references/retours.md' "$SKILL_SRC/" "$SKILL_DST/"
for f in mon-setup.md retours.md; do
  [ -f "$SKILL_DST/references/$f" ] || cp "$SKILL_SRC/references/$f" "$SKILL_DST/references/$f"
done
sed -i '' "s#\`~/Developer/resolve-mcp-bridge\` (modifier si autre)#\`$BRIDGE_DIR\`#" "$SKILL_DST/references/mon-setup.md" || true
sed -i '' "s#^- DaVinci Resolve : À COMPLÉTER.*#- DaVinci Resolve : version $RV — application utilisée : $RESOLVE_APP (RESOLVE_SCRIPT_LIB du MCP)#" "$SKILL_DST/references/mon-setup.md" || true
head -3 "$SKILL_DST/SKILL.md"

say_step "10. Test de communication avec Resolve (lecture seule)"
echo "Resolve doit être ouvert avec un projet, et Préférences > Système > Général >"
echo "'External scripting using' = Local."
if pgrep -xq "Resolve"; then
  PYTHONPATH="$BRIDGE_DIR/src" "$BRIDGE_DIR/.venv/bin/python" "$SKILL_DST/scripts/check_resolve.py" \
    || echo "Connexion impossible : voir le message ci-dessus."
else
  echo "Resolve ne tourne pas : ouvre-le puis lance :"
  echo "  RESOLVE_SCRIPT_LIB=\"$RESOLVE_LIB\" PYTHONPATH=\"$BRIDGE_DIR/src\" \"$BRIDGE_DIR/.venv/bin/python\" \"$SKILL_DST/scripts/check_resolve.py\""
fi

printf '\nTerminé. Redémarre Claude Code, puis tape /youtube-vlog-editor ou /mcp pour vérifier.\n'
