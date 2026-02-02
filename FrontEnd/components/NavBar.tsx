// components/NavBar.tsx
"use client";

import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";

export default function NavBar() {
  const { data: session, status } = useSession();
  const userLabel = session?.user?.name || session?.user?.email || "Player";
  const isAuthed = status === "authenticated";

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        backdropFilter: "blur(14px)",
        background:
          "linear-gradient(120deg, rgba(17,24,39,0.88), rgba(12,16,32,0.92))",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "12px 18px",
          display: "flex",
          alignItems: "center",
          gap: 18,
          color: "#e5e7eb",
        }}
      >
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            textDecoration: "none",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background:
                "linear-gradient(135deg, #22c55e 0%, #10b981 50%, #22d3ee 100%)",
              display: "grid",
              placeItems: "center",
              color: "#0b1021",
              fontWeight: 800,
              letterSpacing: "-0.03em",
            }}
          >
            NG
          </div>
          <div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#f8fafc",
              }}
            >
              Ninja Gaming
            </div>
            <div style={{ fontSize: 12, color: "#9ca3af" }}>
              Cloud play without the wait
            </div>
          </div>
        </Link>

        <nav
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginLeft: "auto",
            marginRight: 10,
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          <Link
            href="/"
            style={{
              color: "#e5e7eb",
              textDecoration: "none",
              padding: "8px 10px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.04)",
            }}
          >
            Home
          </Link>
          <Link
            href="/search"
            style={{
              color: "#e5e7eb",
              textDecoration: "none",
              padding: "8px 10px",
              borderRadius: 10,
              border: "1px solid transparent",
            }}
          >
            Browse
          </Link>
          <Link
            href="/protected"
            style={{
              color: "#e5e7eb",
              textDecoration: "none",
              padding: "8px 10px",
              borderRadius: 10,
              border: "1px solid transparent",
            }}
          >
            Library
          </Link>
          <Link
            href="/play/featured"
            style={{
              color: "#0b1021",
              textDecoration: "none",
              padding: "10px 14px",
              borderRadius: 12,
              fontWeight: 800,
              background:
                "linear-gradient(120deg, #10b981 0%, #22d3ee 40%, #8b5cf6 100%)",
              boxShadow: "0 12px 30px rgba(16,185,129,0.35)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            Play Now
          </Link>
        </nav>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#cbd5e1",
            fontSize: 13,
          }}
        >
          {status === "loading" && <span>...</span>}
          {isAuthed && (
            <span
              style={{
                padding: "6px 10px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.08)",
                maxWidth: 160,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={userLabel}
            >
              {userLabel}
            </span>
          )}
          {status !== "loading" && (
            <button
              type="button"
              onClick={() => (isAuthed ? signOut() : signIn("google"))}
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.12)",
                background: isAuthed
                  ? "rgba(239,68,68,0.1)"
                  : "linear-gradient(120deg, #22d3ee, #8b5cf6)",
                color: isAuthed ? "#fecaca" : "#0b1021",
                fontWeight: 700,
                cursor: "pointer",
                minWidth: 90,
              }}
            >
              {isAuthed ? "Logout" : "Sign In"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
