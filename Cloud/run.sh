cat << 'EOF' > "run.sh"
#!/usr/bin/env bash
set -euo pipefail

# --- Make Doom talk to the PulseAudio started by start.sh ---

# Inherit from start.sh if set, otherwise use the same defaults
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/pulse-runtime}"
export PULSE_SERVER="${PULSE_SERVER:-unix:${XDG_RUNTIME_DIR}/pulse/native}"
export SDL_AUDIODRIVER="${SDL_AUDIODRIVER:-pulseaudio}"

echo "[run.sh] XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR}"
echo "[run.sh] PULSE_SERVER=${PULSE_SERVER}"
echo "[run.sh] SDL_AUDIODRIVER=${SDL_AUDIODRIVER}"

# (Optional) these installs really belong in the image, but leaving them since you had them:
apt-get update
apt-get install -y --no-install-recommends libsdl2-mixer-2.0-0 libsdl2-net-2.0-0

# Quick sanity check of the chocolate-doom binary
ldd /games/engines/chocolate-doom/chocolate-doom | grep SDL2 || true

# Directory this script lives in (i.e. /games/<GAME_ID>/games inside the pod)
GAME_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Engine directory & binary on the shared PVC
ENGINE_DIR="${ENGINE_DIR:-/games/engines/chocolate-doom}"
BIN="${BIN:-${ENGINE_DIR}/chocolate-doom}"

# Our IWAD on the shared volume
IWAD="${GAME_DIR}/freedoom1.wad"

echo "[run.sh] launching Doom from ${GAME_DIR}"
echo "[run.sh] using ENGINE_DIR=${ENGINE_DIR}"
echo "[run.sh] using BIN=${BIN}"
echo "[run.sh] using IWAD=${IWAD}"

# If Doom can't init audio, it should complain here; its stderr is in /tmp/game-<GAME_ID>.log
exec "${BIN}" -iwad "${IWAD}" "$@"
EOF