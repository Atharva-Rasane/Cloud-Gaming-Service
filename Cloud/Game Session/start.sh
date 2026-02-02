#!/usr/bin/env bash
set -euo pipefail

DISPLAY="${DISPLAY:-:99}"
XVFB_WHD="${XVFB_WHD:-1280x720x24}"
GAMES_ROOT="${GAMES_ROOT:-/games}"   # set this to /gameshare in your Deployment if you want
GAME_ID="${GAME_ID:-0}"
WEBRTC_WEBROOT_CANDIDATE="/usr/local/share/webrtc-streamer/html"

echo "[start] launching pulseaudio with virtual game sink (generic)"

# --- PulseAudio (user mode) + virtual sink for ALL games ---
# Use a private runtime dir so pulseaudio & pactl can talk inside the container
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/pulse-runtime}"
mkdir -p "${XDG_RUNTIME_DIR}"
chmod 700 "${XDG_RUNTIME_DIR}"

# Make sure we don't point to a wrong/remote server BEFORE starting pulseaudio
unset PULSE_SERVER

# Start pulseaudio in user mode
pulseaudio -D \
  --exit-idle-time=-1 \
  --disable-shm=true \
  --log-target=file:/tmp/pulseaudio.log

sleep 2

# Now tell all clients (games + webrtc-streamer) which Pulse server to use
export PULSE_SERVER="unix:${XDG_RUNTIME_DIR}/pulse/native"
echo "[start] XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR}"
echo "[start] PULSE_SERVER=${PULSE_SERVER}"

echo "[pulse] checking connection with pactl"
if ! pactl info >/tmp/pactl-info.log 2>&1; then
  echo "[pulse][ERROR] pactl cannot talk to pulseaudio; dumping logs:"
  echo "----- /tmp/pactl-info.log -----"
  cat /tmp/pactl-info.log || true
  echo "----- /tmp/pulseaudio.log -----"
  cat /tmp/pulseaudio.log || true
else
  echo "[pulse] pulseaudio is up"
fi

# Create a null sink for game audio and use its monitor as default source
# This is generic: any game that outputs to Pulse default sink gets mixed here.
pactl load-module module-null-sink sink_name=gamesink \
  sink_properties=device.description="gamesink" >/tmp/pulse-null-sink-id

pactl set-default-sink gamesink
pactl set-default-source gamesink.monitor

# Optional debug: log sinks/sources once
{
  echo "---- sinks ----"
  pactl list short sinks
  echo "---- sources ----"
  pactl list short sources
} >> /tmp/pulse-debug.log 2>&1 || true

echo "[start] DISPLAY=${DISPLAY} XVFB=${XVFB_WHD}"
echo "[start] GAMES_ROOT=${GAMES_ROOT} GAME_ID=${GAME_ID}"

# --- Xvfb ---
echo "[start] launching Xvfb"
Xvfb "${DISPLAY}" -screen 0 "${XVFB_WHD}" -nolisten tcp >/tmp/xvfb.log 2>&1 &
XVFB_PID=$!
sleep 0.5
export DISPLAY

# --- Openbox ---
echo "[start] launching openbox"
openbox >/tmp/openbox.log 2>&1 &
OPENBOX_PID=$!
sleep 0.5

# --- launch game from PVC, if run.sh exists ---
# Layout:
#   ${GAMES_ROOT}/${GAME_ID}/run.sh
#   ${GAMES_ROOT}/${GAME_ID}/games/...
#   ${GAMES_ROOT}/${GAME_ID}/engines/...
GAME_DIR="${GAMES_ROOT}/${GAME_ID}"
GAME_RUN="${GAME_DIR}/games/run.sh"
GAME_PID=""

if [[ -x "${GAME_RUN}" ]]; then
  echo "[start] launching game for GAME_ID=${GAME_ID} via ${GAME_RUN}"
  "${GAME_RUN}" >/tmp/game-${GAME_ID}.log 2>&1 &
  GAME_PID=$!
  sleep 1
  if ! ps -p "${GAME_PID}" >/dev/null 2>&1; then
    echo "[ERROR] game exited immediately; last log lines:"
    tail -n 40 "/tmp/game-${GAME_ID}.log" || true
  else
    echo "  [ok] game running (pid ${GAME_PID})"
  fi
else
  echo "[WARN] no game run.sh found at ${GAME_RUN}; no game will be started."
fi

# --- input API ---
echo "[start] launching input server on 0.0.0.0:9000"
python3 -m uvicorn input_server:app --host 0.0.0.0 --port 9000 >/tmp/input_server.log 2>&1 &
INPUT_PID=$!

# --- WebRTC streamer ---
WEBRTC_ARGS=(-H 0.0.0.0:8000)
if [[ -d "${WEBRTC_WEBROOT_CANDIDATE}" ]]; then
  echo "[start] detected webroot at ${WEBRTC_WEBROOT_CANDIDATE}"
  WEBRTC_ARGS+=(-w "${WEBRTC_WEBROOT_CANDIDATE}")
else
  echo "[start] no explicit webroot found, using default"
fi

STREAM_NAME="${STREAM_NAME:-game}"

echo "[start] launching webrtc-streamer with audio: ${WEBRTC_ARGS[*]} -n ${STREAM_NAME} -u screen://0 -U audiocap://default -a 4 -v -v"

# NOTE: -a 4  -> force PulseAudio layer on Linux
#       -v -v -> verbose logs so we can see audio init details
webrtc-streamer -v -v \
  "${WEBRTC_ARGS[@]}" \
  -a 4 \
  -n "${STREAM_NAME}" \
  -u screen://0 \
  -U audiocap://default
RET=$?

echo "[stop] webrtc-streamer exited with code ${RET}, cleaning up…"
kill "${INPUT_PID}" "${OPENBOX_PID}" "${XVFB_PID}" 2>/dev/null || true
if [[ -n "${GAME_PID}" ]]; then
  kill "${GAME_PID}" 2>/dev/null || true
fi
# Also stop pulseaudio
killall pulseaudio 2>/dev/null || true

exit "${RET}"
