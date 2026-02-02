import os
import re
import time
import json
import threading
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from kubernetes import client, config
from kubernetes.client import AppsV1Api, CoreV1Api
from kubernetes.client.rest import ApiException

import redis  # pip install redis

# =========================
#        CONFIG
# =========================

NAMESPACE = os.environ.get("SESSION_NAMESPACE", "cloud-gaming")
GAME_IMAGE = os.environ["GAME_IMAGE"]  # e.g. us-central1-docker.pkg.dev/.../doom-webrtc-generic
PVC_NAME = os.environ.get("GAME_PVC_NAME", "game-assets-pvc")
IDLE_TIMEOUT_SEC = int(os.environ.get("IDLE_TIMEOUT_SEC", "300"))
GAMES_ROOT = os.environ.get("GAMES_ROOT", "/games")

# Optional per-user saves PVC + HOME root
USER_SAVES_PVC_NAME = os.environ.get("USER_SAVES_PVC_NAME")          # e.g. "user-saves-pvc"
USER_HOME_ROOT = os.environ.get("USER_HOME_ROOT", "/home/gamer")     # mount point in game pod

# Redis config
REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
SESSION_QUEUE_KEY = os.environ.get("SESSION_QUEUE_KEY", "session:create:queue")
SESSION_HASH_PREFIX = os.environ.get("SESSION_HASH_PREFIX", "session:")

app = FastAPI(title="Cloud Gaming Session Manager")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

apps_api: AppsV1Api | None = None
core_api: CoreV1Api | None = None
redis_client: redis.Redis | None = None


# =========================
#   K8s + Redis INIT
# =========================

@app.on_event("startup")
def init_k8s_and_redis():
    global apps_api, core_api, redis_client

    # K8s
    try:
        config.load_incluster_config()
    except Exception:
        config.load_kube_config()

    apps_api = client.AppsV1Api()
    core_api = client.CoreV1Api()

    # Redis
    redis_client = redis.from_url(REDIS_URL, decode_responses=True)

    # Start background worker thread
    t = threading.Thread(target=session_worker_loop, daemon=True)
    t.start()


# =========================
#      UTILITIES
# =========================

def sanitize(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^a-z0-9\-]", "-", s)
    s = re.sub(r"-+", "-", s).strip("-")
    if not s:
        s = "x"
    if not re.match(r"^[a-z0-9]", s):
        s = "x" + s
    return s[:50]


def session_name(user_id: str, game_id: str) -> str:
    return f"game-session-{sanitize(user_id)}-{sanitize(game_id)}"


def session_hash_key(name: str) -> str:
    return f"{SESSION_HASH_PREFIX}{name}"


def deployment_exists(name: str) -> bool:
    try:
        apps_api.read_namespaced_deployment(name=name, namespace=NAMESPACE)
        return True
    except ApiException as e:
        if e.status == 404:
            return False
        raise


def service_exists(name: str) -> bool:
    try:
        core_api.read_namespaced_service(name=name, namespace=NAMESPACE)
        return True
    except ApiException as e:
        if e.status == 404:
            return False
        raise


def create_game_deployment(name: str, user_id: str, game_id: str):
    labels = {
        "app": "game-session",
        "user-id": sanitize(user_id),
        "game-id": sanitize(game_id),
        "session-name": name,
    }

    # base volume mounts / volumes
    volume_mounts: list[client.V1VolumeMount] = [
        client.V1VolumeMount(
            name="game-assets",
            mount_path="/games",
            read_only=True,
        )
    ]

    volumes: list[client.V1Volume] = [
        client.V1Volume(
            name="game-assets",
            persistent_volume_claim=client.V1PersistentVolumeClaimVolumeSource(
                claim_name=PVC_NAME
            ),
        )
    ]

    # optional user saves
    if USER_SAVES_PVC_NAME:
        sub_path = f"{sanitize(user_id)}/{sanitize(game_id)}"
        volume_mounts.append(
            client.V1VolumeMount(
                name="user-saves",
                mount_path=USER_HOME_ROOT,
                sub_path=sub_path,
            )
        )
        volumes.append(
            client.V1Volume(
                name="user-saves",
                persistent_volume_claim=client.V1PersistentVolumeClaimVolumeSource(
                    claim_name=USER_SAVES_PVC_NAME
                ),
            )
        )

    env = [
        client.V1EnvVar(name="GAME_ID", value=game_id),
        client.V1EnvVar(name="USER_ID", value=user_id),
        client.V1EnvVar(name="GAMES_ROOT", value=GAMES_ROOT),
        client.V1EnvVar(name="DISPLAY", value=":99"),
        client.V1EnvVar(name="XVFB_WHD", value="1280x720x24"),
        client.V1EnvVar(name="IDLE_TIMEOUT_SEC", value=str(IDLE_TIMEOUT_SEC)),
    ]

    if USER_SAVES_PVC_NAME:
        env.append(client.V1EnvVar(name="HOME", value=USER_HOME_ROOT))

    container = client.V1Container(
        name="runner",
        image=GAME_IMAGE,
        image_pull_policy="IfNotPresent",
        env=env,
        ports=[
            client.V1ContainerPort(container_port=8000, name="webrtc"),
            client.V1ContainerPort(container_port=9000, name="input"),
        ],
        volume_mounts=volume_mounts,
    )

    pod_spec = client.V1PodSpec(
        containers=[container],
        volumes=volumes,
    )

    template = client.V1PodTemplateSpec(
        metadata=client.V1ObjectMeta(labels=labels),
        spec=pod_spec,
    )

    spec = client.V1DeploymentSpec(
        replicas=1,
        selector=client.V1LabelSelector(match_labels=labels),
        template=template,
    )

    body = client.V1Deployment(
        api_version="apps/v1",
        kind="Deployment",
        metadata=client.V1ObjectMeta(name=name, labels=labels),
        spec=spec,
    )

    apps_api.create_namespaced_deployment(namespace=NAMESPACE, body=body)


def create_game_service(name: str, user_id: str, game_id: str):
    labels = {
        "app": "game-session",
        "user-id": sanitize(user_id),
        "game-id": sanitize(game_id),
        "session-name": name,
    }

    spec = client.V1ServiceSpec(
        type="LoadBalancer",
        selector=labels,
        ports=[
            client.V1ServicePort(name="webrtc", port=8000, target_port="webrtc"),
            client.V1ServicePort(name="input", port=9000, target_port="input"),
        ],
    )

    body = client.V1Service(
        api_version="v1",
        kind="Service",
        metadata=client.V1ObjectMeta(name=name, labels=labels),
        spec=spec,
    )

    core_api.create_namespaced_service(namespace=NAMESPACE, body=body)


def wait_for_service_ip(name: str, timeout: int = 120) -> Optional[str]:
    start = time.time()
    while time.time() - start < timeout:
        svc = core_api.read_namespaced_service(name=name, namespace=NAMESPACE)
        ing = svc.status.load_balancer.ingress
        if ing:
            ip = ing[0].ip or ing[0].hostname
            if ip:
                return ip
        time.sleep(2)
    return None


# =========================
#   REDIS WORKER LOGIC
# =========================

def enqueue_session(name: str, user_id: str, game_id: str):
    """
    Push a creation task into Redis. Idempotent-ish: caller is expected
    to only enqueue when status is not already queued/creating.
    """
    payload = {"name": name, "user_id": user_id, "game_id": game_id}
    redis_client.rpush(SESSION_QUEUE_KEY, json.dumps(payload))


def session_worker_loop():
    """
    Background worker:
    - BLPOP from Redis queue
    - Create deployment + service
    - Wait for LB IP
    - Store status + URLs back into Redis hash
    """
    while True:
        try:
            _, raw = redis_client.blpop(SESSION_QUEUE_KEY)
            task = json.loads(raw)

            name = task["name"]
            user_id = task["user_id"]
            game_id = task["game_id"]
            key = session_hash_key(name)

            # If already ready, skip (idempotent)
            existing = redis_client.hgetall(key)
            if existing.get("status") == "ready":
                continue

            redis_client.hset(key, mapping={"status": "creating", "name": name})

            try:
                if not deployment_exists(name):
                    create_game_deployment(name, user_id, game_id)

                if not service_exists(name):
                    create_game_service(name, user_id, game_id)

                ip = wait_for_service_ip(name, timeout=120)
                if ip:
                    webrtc_url = f"http://{ip}:8000"
                    input_url = f"http://{ip}:9000/input"
                    status = "ready"
                else:
                    webrtc_url = None
                    input_url = None
                    status = "pending"

                redis_client.hset(
                    key,
                    mapping={
                        "status": status,
                        "name": name,
                        "webrtc_url": webrtc_url or "",
                        "input_url": input_url or "",
                    },
                )
            except Exception as e:
                # Store error in Redis but don't crash the worker
                redis_client.hset(
                    key,
                    mapping={
                        "status": "error",
                        "error": repr(e),
                    },
                )
        except Exception as e:
            # Last-resort: log and sleep a bit before retrying
            print(f"[session_worker_loop] error: {e!r}")
            time.sleep(2)


# =========================
#   API MODELS & ROUTES
# =========================

class SessionResponse(BaseModel):
    name: str
    webrtc_url: Optional[str]
    input_url: Optional[str]
    stream_name: str = "screen://0"
    status: str
    error: Optional[str] = None


@app.get("/session/{user_id}/{game_id}", response_model=SessionResponse)
def get_or_create_session(user_id: str, game_id: str):
    """
    Producer endpoint:
    - Reads current session state from Redis
    - If ready: return URLs
    - If not present: mark queued and enqueue
    - If queued/creating/pending: just return status
    """
    name = session_name(user_id, game_id)
    key = session_hash_key(name)

    data = redis_client.hgetall(key) if redis_client is not None else {}

    status = data.get("status")

    # New session: set to queued and enqueue
    if not status:
        status = "queued"
        redis_client.hset(
            key,
            mapping={
                "status": status,
                "name": name,
            },
        )
        enqueue_session(name, user_id, game_id)

    # If error, surface it
    error = data.get("error")

    webrtc_url = data.get("webrtc_url") or None
    input_url = data.get("input_url") or None

    return SessionResponse(
        name=name,
        webrtc_url=webrtc_url,
        input_url=input_url,
        status=status,
        error=error,
    )


@app.get("/health")
def health():
    return {
        "ok": True,
        "namespace": NAMESPACE,
        "redis": bool(redis_client is not None),
    }
