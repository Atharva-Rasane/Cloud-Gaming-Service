import os
import time
import json
from typing import Dict, Any, Optional
from urllib.parse import urlparse

import redis
import requests
from kubernetes import client, config
from kubernetes.client.rest import ApiException

# -----------------------------------------------------
# Config
# -----------------------------------------------------
NAMESPACE = os.environ.get("SESSION_NAMESPACE", "cloud-gaming")
REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
IDLE_TIMEOUT_SEC = int(os.environ.get("IDLE_TIMEOUT_SEC", "300"))
CHECK_INTERVAL_SEC = int(os.environ.get("CHECK_INTERVAL_SEC", "30"))  # how often to sweep

IDLE_ENDPOINT = os.environ.get("IDLE_ENDPOINT", "/idleTime")  # path on port 8000


# -----------------------------------------------------
# Init K8s + Redis
# -----------------------------------------------------
try:
    config.load_incluster_config()
except Exception:
    config.load_kube_config()

apps_api = client.AppsV1Api()
core_api = client.CoreV1Api()

r = redis.from_url(REDIS_URL, decode_responses=True)


# -----------------------------------------------------
# Helpers
# -----------------------------------------------------
def redis_key_for_session(name: str) -> str:
    # Must match session-manager's key convention: session:{session_name}
    return f"session:{name}"


def iter_sessions():
    """
    Generator over all session hashes stored by session-manager:
      keys: session:<session-name>
    """
    cursor = 0
    pattern = "session:*"
    while True:
        cursor, keys = r.scan(cursor=cursor, match=pattern, count=100)
        for k in keys:
            yield k
        if cursor == 0:
            break


def extract_ip_or_host_from_session(session_data: Dict[str, Any]) -> Optional[str]:
    """
    New session-manager stores webrtc_url/input_url instead of raw ip.
    Try to get ip/hostname from:
      - session_data["ip"] if present (for compatibility)
      - parsed hostname of webrtc_url
    """
    # Old layout compatibility
    ip = session_data.get("ip")
    if ip:
        return ip

    webrtc_url = session_data.get("webrtc_url") or ""
    if not webrtc_url:
        return None

    try:
        parsed = urlparse(webrtc_url)
        host = parsed.hostname
        return host
    except Exception:
        return None


def fetch_idle_time(host: str) -> float | None:
    """
    Call http://<host>:8000/idleTime (or custom endpoint) and return idle_time_sec.
    If call fails or response invalid, return None.
    """
    # We always hit port 8000; host can be IP or LB hostname.
    url = f"http://{host}:9000{IDLE_ENDPOINT}"
    try:
        resp = requests.get(url, timeout=3)
        resp.raise_for_status()
        data = resp.json()
        # Expected: {"idle_time_sec": 123} or {"idleTime": "..."} etc.
        if "idle_time_sec" in data:
            return float(data["idle_time_sec"])
        if "idleTime" in data:
            return float(data["idleTime"])
        return None
    except Exception as e:
        print(f"[idle-reaper] failed to fetch idle time from {url}: {e}")
        return None


def reap_session(session_name: str, redis_key: str):
    """
    Delete the Deployment + Service for this session, and remove from Redis.
    """
    print(f"[idle-reaper] Reaping idle session: {session_name}")

    # Delete Deployment
    try:
        apps_api.delete_namespaced_deployment(
            name=session_name,
            namespace=NAMESPACE,
            grace_period_seconds=0,
            propagation_policy="Background",
        )
        print(f"[idle-reaper] Deleted deployment {session_name}")
    except ApiException as e:
        if e.status != 404:
            print(f"[idle-reaper] Error deleting deployment {session_name}: {e}")

    # Delete Service
    try:
        core_api.delete_namespaced_service(
            name=session_name,
            namespace=NAMESPACE,
        )
        print(f"[idle-reaper] Deleted service {session_name}")
    except ApiException as e:
        if e.status != 404:
            print(f"[idle-reaper] Error deleting service {session_name}: {e}")

    # Delete Redis entry
    r.delete(redis_key)
    print(f"[idle-reaper] Deleted redis key {redis_key}")


# -----------------------------------------------------
# Main loop
# -----------------------------------------------------
def main():
    print(
        f"[idle-reaper] Starting idle reaper: namespace={NAMESPACE}, "
        f"IDLE_TIMEOUT_SEC={IDLE_TIMEOUT_SEC}, CHECK_INTERVAL_SEC={CHECK_INTERVAL_SEC}"
    )

    while True:
        try:
            for key in iter_sessions():
                # key looks like "session:game-session-..."
                session_data = r.hgetall(key)
                if not session_data:
                    continue

                # The new session-manager stores "name" and "status"
                session_name = session_data.get("name")
                if not session_name:
                    # Derive from key if not stored
                    session_name = key.split("session:", 1)[-1]

                # Only look at sessions that are actually running
                status = session_data.get("status", "")
                if status != "ready":
                    # queued / creating / pending / error → skip for reaping
                    continue

                host = extract_ip_or_host_from_session(session_data)
                if not host:
                    # No IP/host yet (likely still pending LB or not stored) → skip
                    continue

                idle = fetch_idle_time(host)
                if idle is None:
                    continue

                if idle >= IDLE_TIMEOUT_SEC:
                    reap_session(session_name, key)

        except Exception as e:
            print(f"[idle-reaper] main loop error: {e}")

        time.sleep(CHECK_INTERVAL_SEC)


if __name__ == "__main__":
    main()
