# Cloud Gaming Service on Kubernetes

**Course:** CSCI 4253 – Datacenter Scale Computing  
**Project:** Final Project – Cloud Gaming Service  
**Team:** Atharva Rasane (solo)

## Architecture Overview

This project is a browser-based cloud gaming service running on a Kubernetes cluster in `us-central1`. Each player gets their **own game pod** and connects to it over **WebRTC** via a Next.js web frontend.

At a high level:

- **Next.js + MongoDB**  
  - Next.js web app handles Google login (NextAuth), game selection UI, and calls into the Session Manager API.  
  - MongoDB stores users, game metadata (title, images, descriptions), and session records.

- **Session Manager Deployment (control plane)**  
  - Exposes an HTTP API (port **8080**) to accept “play game” requests from the frontend.  
  - When a user clicks **Play**, the Session Manager:
    - Validates `userId` + `gameId`.
    - Pushes a job into **Redis** (queue).

- **Redis (queue + metadata)**  
  - Holds pending session-creation jobs for the Session Creator worker.
  - Can also be used as a lightweight cache for session metadata.

- **Session Creator worker**  
  - Consumes jobs from Redis and talks directly to the **Kubernetes API**.  
  - For each session, it:
    - Creates a **Deployment** + **Service** for a single game pod.  
    - Mounts the **shared game data volume** (read-only) and the **per-user save volume** (read-write).  
    - Writes session details back to the database.

- **Game Session Deployment (one pod per user)**  
  - Game pod includes:
    - A **game container** (e.g., Chocolate Doom) using a shared engine + per-game assets.  
    - A **WebRTC streamer** container that streams video + audio and receives user input.  
  - Exposed via the **Game Session Service** (ports **8000** and **9000** in the cluster).  
  - The browser sets up a WebRTC connection to this Service, then:
    - Sends keyboard/mouse input to the pod.
    - Receives real-time game video/audio streams.

- **Persistent Volumes**  
  - **Game Data PV** (read-only in pods) – holds engine binaries and large game assets.  
  - **User Save PV** (per-user/per-game path) – stores save files so they survive pod restarts.

- **Idle Reaper Deployment**  
  - Periodically lists current game sessions in Kubernetes and in the session database.  
  - For each running session, it requests the current idle time and compares it to a threshold.  
  - If a session has been idle too long:
    - Deletes the corresponding Deployment/Service.
    - Removes the session record from the DB.
    - **Does not delete** the user’s save data on the PV.

- **Object Store**  
  - Holds static web assets and game images (thumbnails, screenshots, videos) used by the Next.js frontend.

End-to-end flow:

1. User opens the web UI, logs in with Google.
2. User selects a game and clicks **Play**.
3. Frontend sends a play request (`userId`, `gameId`) to Session Manager.
4. Session Creator builds a new game pod + Service with the appropriate volumes.
5. Frontend receives the session endpoint and establishes a WebRTC connection.
6. User plays the game entirely in the browser; saves are written to the user’s PV path.
7. Idle Reaper later cleans up pods that have been idle beyond the configured timeout; saves remain.

You can find the full architecture diagram here (exported from the report):

![Cloud Gaming Architecture](./architecture-diagram.png)

---

## Deployment Checks & Prerequisites

Before following the detailed setup steps below, make sure that:

- You have a **GCP project** with:
  - GKE API enabled.
  - Artifact Registry enabled.
  - Permissions to create clusters, disks, and Artifact Registry repos.
- Your local environment (or Cloud Shell) has:
  - `gcloud` and `kubectl` configured for the target project and region.
  - Docker or another container build tool to build and push the game session image.
- Your chosen **region/zone** (e.g., `us-central1` / `us-central1-c`) matches:
  - The GKE cluster region/zone.
  - The Artifact Registry region for the game image.

If any of these are not set up, fix them first to avoid confusing Kubernetes or image-pull errors.

---

## Cloud Setup

⚠️ **Important:** The values and commands below are used by the graders; do **not** rename resources or change ports unless you also update the code/YAML accordingly.

> **Do not change anything in this section; only substitute the `<<PLACEHOLDER>>` values as instructed.**

Create Name Space
```bash
kubectl create namespace cloud-gaming
````

Add the separate Filestore IPs in
`game-assets-pv.yaml`
`user-saves-pv.yaml`
in the `Cloud` folder.

Build and push the game session image to an Artifact Registry repository in the same region as the GKE cluster (for example, `us-central1` for faster image pulls), then update in `cloud-gaming.yaml` in the `Cloud` folder to use the full image path, e.g.

```yaml
value: "us-central1-docker.pkg.dev/charged-mind-471216-t6/game-images/doom-webrtc-generic:v7"
```

instead of:

```yaml
value: "<<Your Game Session Image Goes Here>>"
```

The session manager and idle reaper Docker images are public on Docker Hub and don’t need to be built, but you can choose to replace them.

Create a cluster, for example (Please note the cluster is a big factor in latency and the below I would consider to be the minimum for the game and configuration):

```bash
gcloud container clusters create cloud-gaming \
  --zone us-central1-c \
  --machine-type n2-standard-4 \
  --num-nodes 1 \
  --enable-autoscaling --min-nodes 1 --max-nodes 4 \
  --disk-type pd-ssd --disk-size 100 \
  --release-channel regular
```

Apply all the YAML files:

```bash
cd Game\ Session
kubectl apply -f user-saves-pv.yaml
kubectl apply -f game-assets-pv.yaml
kubectl apply -f user-saves-pv.yaml
kubectl apply -f cloud-gaming.yaml
kubectl apply -f temp-file-putter.yaml
```

---

## Game Installation (Temp File Putter Pod)

Bash into the temp file putter pod:

```bash
kubectl exec -it <<Replace this with the pod>> -n cloud-gaming -- bash
```

Now run the following commands to install and place Chocolate Doom in the proper directories:

```bash
apt-get update
apt-get install -y chocolate-doom freedoom

# Make engine + game dirs
mkdir -p /games/engines/chocolate-doom
mkdir -p /games/cd123/games    # change cd123 to your GAME_ID

# Put the engine binary where run.sh expects it
cp /usr/games/chocolate-doom \
   /games/engines/chocolate-doom/chocolate-doom

# Copy an IWAD (Freedoom Phase 1) into the game dir
cp /usr/share/games/doom/freedoom1.wad \
   /games/cd123/games/freedoom1.wad
```

Once this is done, go into:

```bash
cd /games/cd123/games
```

and put the `run.sh` script. You can either upload `run.sh` from the `Cloud` folder or use the below command:

```bash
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
IWAD="${GAME_DIR}/freedoom1.wad}"

echo "[run.sh] launching Doom from ${GAME_DIR}"
echo "[run.sh] using ENGINE_DIR=${ENGINE_DIR}"
echo "[run.sh] using BIN=${BIN}"
echo "[run.sh] using IWAD=${IWAD}"

# If Doom can't init audio, it should complain here; its stderr is in /tmp/game-<GAME_ID>.log
exec "${BIN}" -iwad "${IWAD}" "$@"
EOF
```

---

## Frontend Setup

Initial install:

```bash
cd FrontEnd
npm i
```

Fill the required fields in `.env.local`:

```env
GOOGLE_CLIENT_ID=<<Google Auth 2 Client Setup ID Here>>
GOOGLE_CLIENT_SECRET=<<Google Auth 2 client Secret here>>
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=some-long-random-string
MONGODB_URI=mongodb://<<Your MongoDB URI Goes Here>>
SESSION_SERVICE_BASE_URL=http://<<Add External Ip of the Session Manager Here after Running the Cloud Setup>>
```

### Seed Game Document in MongoDB

Paste this document into the MongoDB `games` collection (replacing the placeholder URLs with files from your bucket). This is only for the game that you set up:

```json
{
  "gameId": "cd123",
  "title": "Chocolate Doom",
  "shortDescription": "A Fun Doom source port that aims to behave like the original DOS Doom.",
  "description": "Chocolate Doom is a source port of Doom that recreates the experience of the original DOS Doom as closely as possible. It keeps the old-school look, feel, and bugs while running on modern systems.",
  "thumbnailUrl": "https://placehold.co/300x200?text=Chocolate-Doom",
  "imageUrls": [
    "https://placehold.co/600x400?text=Screenshot+1",
    "https://placehold.co/600x400?text=Screenshot+2",
    "https://placehold.co/600x400?text=Screenshot+3"
  ],
  "videoUrl": "https://www.youtube.com/embed/dQw4w9WgXcQ",
  "reviewLinks": [
    {
      "siteName": "Example Reviews",
      "url": "https://example.com/reviews/chocolate-doom"
    },
    {
      "siteName": "Retro Games Hub",
      "url": "https://example.com/retro/chocolate-doom"
    }
  ]
}
```

With all of this done, a user can open the web UI, sign in, click **Play** on Chocolate Doom, and start playing via the cloud gaming session.