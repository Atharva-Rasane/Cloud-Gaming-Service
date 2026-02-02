// app/games/[gameId]/page.tsx
import { connectDB } from "@/lib/mongoose";
import { Game } from "@/models/Game";
import type { IGame } from "@/models/Game";
import Link from "next/link";
import { notFound } from "next/navigation";
import { placeholderHero } from "@/app/page";

interface GamePageProps {
  params: Promise<{ gameId: string }>;
}

export default async function GamePage({ params }: GamePageProps) {
  const { gameId } = await params;

  await connectDB();
  const game: IGame | null = await Game.findOne({ gameId }).lean();

  if (!game) {
    notFound();
  }

  const recommendations: IGame[] = await Game.find({
    gameId: { $ne: gameId },
  })
    .limit(4)
    .lean();

  const mainImage =
    game.thumbnailUrl || game.imageUrls?.[0] || "/img/anime/details-pic.jpg";

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 18% 18%, rgba(99,102,241,0.12), transparent 32%), radial-gradient(circle at 82% 4%, rgba(34,197,94,0.12), transparent 26%), #060814",
        color: "#e5e7eb",
        fontFamily: '"Saira", "Mulish", system-ui, -apple-system, sans-serif',
        paddingBottom: 48,
      }}
    >
      <section
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: "26px 20px 0",
          display: "grid",
          gap: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#cbd5e1",
            fontSize: 14,
          }}
        >
          <Link
            href="/"
            style={{ color: "#22d3ee", textDecoration: "none", fontWeight: 700 }}
          >
            Home
          </Link>
          <span style={{ opacity: 0.5 }}>/</span>
          <span>{game.title}</span>
        </div>

        <div
          style={{
            position: "relative",
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.08)",
            minHeight: 320,
            backgroundImage: `linear-gradient(120deg, rgba(6,8,20,0.85), rgba(6,8,20,0.5)), url(${mainImage})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            boxShadow: "0 28px 80px rgba(0,0,0,0.6)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.15fr 0.85fr",
              gap: 0,
            }}
          >
            <div style={{ padding: "26px 24px 24px", display: "grid", gap: 14 }}>
              <div
                style={{
                  display: "inline-flex",
                  gap: 10,
                  alignItems: "center",
                  padding: "8px 12px",
                  borderRadius: 12,
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  fontSize: 12,
                  maxWidth: "fit-content",
                }}
              >
                Cloud Ready
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: "#22c55e",
                    boxShadow: "0 0 0 5px rgba(34,197,94,0.2)",
                  }}
                />
              </div>
              <div>
                <h1
                  style={{
                    margin: "6px 0",
                    fontSize: "2rem",
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {game.title}
                </h1>
                <p style={{ margin: 0, color: "#cbd5e1" }}>
                  {game.shortDescription}
                </p>
              </div>
              <p style={{ margin: 0, color: "#e2e8f0" }}>{game.description}</p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link
                  href={`/play/${game.gameId}`}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 12,
                    background:
                      "linear-gradient(120deg, #10b981 0%, #22d3ee 40%, #8b5cf6 100%)",
                    color: "#0b1021",
                    fontWeight: 800,
                    textDecoration: "none",
                    boxShadow: "0 14px 32px rgba(16,185,129,0.35)",
                  }}
                >
                  Play Now
                </Link>
                <Link
                  href="/search"
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.06)",
                    color: "#e2e8f0",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  Explore more
                </Link>
              </div>
            </div>
            <div
              style={{
                padding: "22px 20px",
                display: "grid",
                gap: 12,
                background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, #060814 100%)",
                backdropFilter: "blur(8px)",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 10,
                  fontSize: 13,
                }}
              >
                {[
                  { label: "Type", value: "Cloud Game" },
                  { label: "Status", value: "Ready to stream" },
                  { label: "Genre", value: "Play anywhere" },
                  { label: "Quality", value: "1080p+" },
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: "1px solid rgba(255,255,255,0.08)",
                      background: "rgba(255,255,255,0.05)",
                    }}
                  >
                    <div style={{ opacity: 0.7, fontSize: 12 }}>{item.label}</div>
                    <div style={{ fontWeight: 700 }}>{item.value}</div>
                  </div>
                ))}
              </div>
              <div
                style={{
                  padding: "12px 12px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "rgba(34,197,94,0.1)",
                  color: "#22c55e",
                  fontWeight: 700,
                }}
              >
                Low latency | Keyboard input ready
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr",
            gap: 16,
            alignItems: "start",
          }}
        >
          <section
            style={{
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "rgba(255,255,255,0.02)",
              padding: "18px 18px 8px",
              boxShadow: "0 22px 60px rgba(0,0,0,0.45)",
            }}
          >
            <div style={{ marginBottom: 10, fontWeight: 700 }}>What players say</div>
            <div style={{ display: "grid", gap: 12 }}>
              {[
                {
                  name: "Chris Curry",
                  time: "1 hour ago",
                  text: "Performance feels great over WebRTC with zero installs.",
                },
                {
                  name: "Lewis Mann",
                  time: "5 hours ago",
                  text: "Boots in seconds; controls map cleanly to keyboard.",
                },
              ].map((r) => (
                <div
                  key={r.name}
                  style={{
                    padding: "12px",
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>{r.name}</strong>
                    <span style={{ color: "#94a3b8", fontSize: 12 }}>{r.time}</span>
                  </div>
                  <p style={{ margin: "6px 0 0", color: "#cbd5e1" }}>{r.text}</p>
                </div>
              ))}
            </div>
          </section>

          <aside
            style={{
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "rgba(255,255,255,0.02)",
              padding: 14,
              boxShadow: "0 22px 60px rgba(0,0,0,0.45)",
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ fontWeight: 700 }}>You might like</div>
            {(recommendations.length ? recommendations : placeholderHero).map(
              (rec, idx) => (
                <Link
                  key={(rec as any).gameId + idx}
                  href={`/games/${(rec as any).gameId}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "70px 1fr",
                    gap: 10,
                    alignItems: "center",
                    textDecoration: "none",
                    padding: "8px 8px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.06)",
                    background: "rgba(255,255,255,0.03)",
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      aspectRatio: "4 / 3",
                      borderRadius: 10,
                      overflow: "hidden",
                      backgroundImage: `url(${
                        (rec as any).thumbnailUrl ||
                        (rec as any).imageUrls?.[0] ||
                        "/img/sidebar/tv-1.jpg"
                      })`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, color: "#f8fafc" }}>
                      {(rec as any).title}
                    </div>
                    <div style={{ color: "#94a3b8", fontSize: 13 }}>Cloud ready</div>
                  </div>
                </Link>
              )
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
