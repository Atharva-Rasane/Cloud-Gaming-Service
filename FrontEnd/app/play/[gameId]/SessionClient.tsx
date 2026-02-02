"use client";

import { useEffect, useMemo, useState } from "react";

type SessionStatus = "queued" | "creating" | "pending" | "ready" | "error";

type SessionPayload = {
  name?: string;
  webrtc_url?: string;
  input_url?: string;
  stream_name?: string;
  status?: string;
  error?: string | null;
};

interface SessionClientProps {
  userId: string;
  gameId: string;
}

const statusSteps: { key: SessionStatus; label: string }[] = [
  { key: "queued", label: "Queued" },
  { key: "creating", label: "Creating" },
  { key: "ready", label: "Ready" },
];

function normalizeStatus(status?: string | null): SessionStatus {
  if (!status) return "queued";
  const normalized = status.toLowerCase() as SessionStatus;
  if (normalized === "pending") return "creating";
  if (["queued", "creating", "ready", "error"].includes(normalized)) {
    return normalized;
  }
  return "creating";
}

export default function SessionClient({ userId, gameId }: SessionClientProps) {
  const [payload, setPayload] = useState<SessionPayload | null>(null);
  const [status, setStatus] = useState<SessionStatus>("queued");
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playerStarted, setPlayerStarted] = useState(false);

  useEffect(() => {
    const startedAt = Date.now();
    const tick = () => setElapsedMs(Date.now() - startedAt);
    const interval = window.setInterval(tick, 1000);
    tick();
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const load = async () => {
      try {
        const response = await fetch(
          `/api/game-sessions/${encodeURIComponent(
            userId
          )}/${encodeURIComponent(gameId)}`,
          { cache: "no-store" }
        );

        if (!response.ok) {
          const message = await response.text();
          throw new Error(message || response.statusText);
        }

        const data: SessionPayload = await response.json();
        if (cancelled) return;

        const nextStatus = normalizeStatus(data.status);
        setPayload(data);
        setStatus(nextStatus);
        setError(data.error ?? null);

        if (nextStatus !== "ready" && nextStatus !== "error") {
          timer = window.setTimeout(load, 2000);
        }
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : "Unable to create session";
        setError(message);
        setStatus("error");
      }
    };

    load();

    return () => {
      cancelled = true;
      if (timer) {
        window.clearTimeout(timer);
      }
    };
  }, [gameId, userId]);

  const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000));

  const receiverHtml = useMemo(() => {
    if (!payload) return "";

    const fallbackWebRtc = "http://104.197.41.173:8000";
    const fallbackInput = "http://104.197.41.173:9000/input";

    const webrtcUrl = JSON.stringify(payload.webrtc_url ?? fallbackWebRtc);
    const inputUrl = JSON.stringify(payload.input_url ?? fallbackInput);
    const streamName = JSON.stringify(payload.stream_name ?? "screen://0");

    const webrtcOrigin = (() => {
      try {
        return new URL(payload.webrtc_url ?? fallbackWebRtc).origin;
      } catch {
        return fallbackWebRtc;
      }
    })();

    return `<!doctype html>
<html lang="en">
<meta charset="utf-8" />
<title>CloudGaming</title>
<style>
  :root {
    color-scheme: dark;
    background: #05060c;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: radial-gradient(circle at 20% 20%, rgba(99,102,241,0.08), transparent 28%), 
                radial-gradient(circle at 80% 10%, rgba(16,185,129,0.08), transparent 25%),
                #05060c;
    color: #e5e7eb;
    font-family: "Saira", "Segoe UI", "Inter", system-ui, -apple-system, sans-serif;
  }
  #root {
    min-height: 100vh;
    display: flex;
    align-items: stretch;
    justify-content: stretch;
    padding: 20px;
  }
  #player {
    position: relative;
    width: 100%;
    height: calc(100vh - 40px);
    max-height: 100vh;
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid rgba(255,255,255,0.08);
    box-shadow: 0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02);
    background: #03030a;
  }
  video {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #000;
    display: block;
  }
  #hud {
    position: absolute;
    top: 16px;
    left: 16px;
    display: flex;
    gap: 10px;
    align-items: center;
    z-index: 2;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.12);
    background: rgba(255,255,255,0.08);
    backdrop-filter: blur(10px);
    font-weight: 600;
    letter-spacing: 0.01em;
    color: #e2e8f0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #22c55e;
    box-shadow: 0 0 0 4px rgba(34,197,94,0.15);
  }
</style>
<div id="root">
  <div id="player">
    <video id="remote" playsinline autoplay></video>
    <div id="hud">
      <span class="pill" id="status"><span class="dot"></span><span class="label">Connecting...</span></span>
      <span class="pill" id="fps">-- fps</span>
    </div>
  </div>
</div>

<script src="${webrtcOrigin}/libs/adapter.min.js"></script>
<script src="${webrtcOrigin}/webrtcstreamer.js"></script>
<script>
  const WEBRTC_SERVER_URL = ${webrtcUrl};
  const STREAM_NAME = ${streamName};
  const INPUT_URL = ${inputUrl};

  const statusEl = document.getElementById("status");
  const fpsEl = document.getElementById("fps");
  const videoEl = document.getElementById("remote");

  let webRtcServer = null;
  let connected = false;
  let frameCount = 0;
  let fpsTimer = null;

  function setStatus(text) {
    const label = statusEl.querySelector(".label");
    if (label) label.textContent = text;
  }

  function startFPSCounter() {
    if (fpsTimer) return;
    if (!("requestVideoFrameCallback" in HTMLVideoElement.prototype)) {
      fpsEl.textContent = "fps n/a";
      return;
    }
    const onFrame = () => {
      frameCount++;
      videoEl.requestVideoFrameCallback(onFrame);
    };
    videoEl.requestVideoFrameCallback(onFrame);
    fpsTimer = setInterval(() => {
      fpsEl.textContent = frameCount.toFixed(0) + " fps";
      frameCount = 0;
    }, 1000);
  }

  async function sendKeyEvent(type, code) {
    if (!connected) return;
    try {
      await fetch(INPUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, code }),
      });
    } catch (e) {
      console.error("input send failed", e);
    }
  }

  function attachInputHandlers() {
    const down = (e) => {
      if (e.repeat) return;
      e.preventDefault();
      sendKeyEvent("down", e.code);
    };
    const up = (e) => {
      e.preventDefault();
      sendKeyEvent("up", e.code);
    };
    document.addEventListener("keydown", down, { passive: false });
    document.addEventListener("keyup", up, { passive: false });

    window.addEventListener("beforeunload", () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
      if (fpsTimer) clearInterval(fpsTimer);
      if (webRtcServer) {
        try { webRtcServer.disconnect(); } catch {}
      }
    });
  }

  function connect() {
    if (connected) return;
    setStatus("Connecting...");

    webRtcServer = new WebRtcStreamer("remote", WEBRTC_SERVER_URL);

    try {
      webRtcServer.connect(STREAM_NAME);
      connected = true;
      setStatus("Live");
      attachInputHandlers();
      startFPSCounter();
    } catch (err) {
      console.error(err);
      setStatus("Error");
    }
  }

  videoEl.addEventListener("play", startFPSCounter, { once: true });
  connect();
</script>`;
  }, [payload]);

  const stepIndex = Math.max(
    0,
    statusSteps.findIndex((step) => step.key === status)
  );
  const waitingCopy =
    status === "error"
      ? "Session failed to start."
      : status === "ready"
      ? "Your session is live."
      : "Preparing your game session...";

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 20% 20%, rgba(99,102,241,0.10), transparent 30%), radial-gradient(circle at 80% 0%, rgba(34,197,94,0.10), transparent 26%), #0b1021",
        color: "#e5e7eb",
        padding: "24px 20px 32px",
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p style={{ opacity: 0.7, letterSpacing: "0.02em", margin: 0 }}>
              Play
            </p>
            <h1
              style={{
                fontSize: "1.75rem",
                fontWeight: 700,
                margin: "4px 0 6px",
              }}
            >
              {gameId}
            </h1>
            <p style={{ margin: 0, color: "#cbd5e1" }}>
              Signed in as <strong>{userId}</strong>
            </p>
          </div>
          <div
            style={{
              display: "flex",
              gap: "8px",
              alignItems: "center",
              fontSize: 14,
              color: "#cbd5e1",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.04)",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background:
                    status === "error"
                      ? "#ef4444"
                      : status === "ready"
                      ? "#22c55e"
                      : "#fbbf24",
                  boxShadow:
                    status === "ready"
                      ? "0 0 0 6px rgba(34,197,94,0.15)"
                      : "none",
                }}
              />
              {waitingCopy}
            </span>
            <span style={{ opacity: 0.7 }}>{elapsedSeconds}s elapsed</span>
          </div>
        </header>

        <section
          style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 16,
            padding: "18px",
            boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 12,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              {statusSteps.map((step, idx) => {
                const done = idx < stepIndex;
                const current = idx === stepIndex;
                const inactive = idx > stepIndex;
                const color =
                  status === "error"
                    ? "#ef4444"
                    : current
                    ? "#a855f7"
                    : done
                    ? "#22c55e"
                    : "#6b7280";
                return (
                  <div
                    key={step.key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        background: color,
                        boxShadow: done
                          ? "0 0 0 6px rgba(34,197,94,0.15)"
                          : current
                          ? "0 0 0 6px rgba(168,85,247,0.2)"
                          : "0 0 0 1px rgba(255,255,255,0.12)",
                      }}
                    />
                    <div style={{ color: "#e5e7eb", fontWeight: 600 }}>
                      {step.label}
                    </div>
                    {idx < statusSteps.length - 1 && (
                      <div
                        style={{
                          width: 50,
                          height: 1,
                          background: inactive
                            ? "rgba(255,255,255,0.08)"
                            : "linear-gradient(90deg, rgba(168,85,247,0.7), rgba(34,197,94,0.7))",
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {status === "error" && (
              <div
                role="alert"
                style={{
                  color: "#fecaca",
                  background: "rgba(239,68,68,0.12)",
                  border: "1px solid rgba(239,68,68,0.25)",
                  padding: "12px 14px",
                  borderRadius: 12,
                }}
              >
                {error ?? "Session failed to start."}
              </div>
            )}

            {status !== "error" && (
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                Status from session manager: <strong>{status}</strong>
              </p>
            )}

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ color: "#94a3b8", fontSize: 14 }}>
                We poll the session service every couple seconds until it's
                ready. Click play once the stream is live.
              </div>
              <button
                type="button"
                onClick={() => setPlayerStarted(true)}
                disabled={status !== "ready" || !payload}
                style={{
                  padding: "12px 18px",
                  borderRadius: 12,
                  fontWeight: 700,
                  letterSpacing: "0.01em",
                  background:
                    status === "ready"
                      ? "linear-gradient(120deg, #10b981, #22c55e)"
                      : "rgba(255,255,255,0.05)",
                  color: status === "ready" ? "#0b0f1a" : "#9ca3af",
                  border: "1px solid rgba(255,255,255,0.15)",
                  cursor:
                    status === "ready" && payload ? "pointer" : "not-allowed",
                  boxShadow:
                    status === "ready"
                      ? "0 15px 35px rgba(16,185,129,0.35)"
                      : "none",
                  transition: "transform 120ms ease, box-shadow 120ms ease",
                }}
              >
                {status === "ready" ? "Play" : "Preparing..."}
              </button>
            </div>
          </div>
        </section>

        {playerStarted && status === "ready" && receiverHtml && (
          <section
            style={{
              background: "transparent",
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.04)",
              boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
            }}
          >
            <iframe
              title="CloudGaming Receiver"
              srcDoc={receiverHtml}
              sandbox="allow-same-origin allow-scripts allow-forms allow-pointer-lock allow-presentation allow-modals"
              allowFullScreen
              style={{
                width: "100%",
                height: "calc(100vh - 160px)",
                border: "none",
                display: "block",
              }}
            />
          </section>
        )}
      </div>
    </main>
  );
}
