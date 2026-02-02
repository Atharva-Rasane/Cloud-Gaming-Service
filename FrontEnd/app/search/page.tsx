// app/search/page.tsx

import Link from "next/link";
import { connectDB } from "@/lib/mongoose";
import { Game } from "@/models/Game";

type SearchPageProps = {
  searchParams: Promise<{
    q?: string;
  }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = (params?.q ?? "").trim();

  await connectDB();

  const filter = q ? { title: { $regex: q, $options: "i" } } : {};
  const games = await Game.find(filter).limit(24).lean();

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 20% 18%, rgba(99,102,241,0.10), transparent 30%), radial-gradient(circle at 80% 4%, rgba(34,197,94,0.10), transparent 24%), #060814",
        color: "#e5e7eb",
        fontFamily: '"Saira", "Mulish", system-ui, -apple-system, sans-serif',
        paddingBottom: 48,
      }}
    >
      <section
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: "28px 20px",
          display: "grid",
          gap: 18,
        }}
      >
        <div
          style={{
            borderRadius: 18,
            border: "1px solid rgba(255,255,255,0.08)",
            background:
              "linear-gradient(120deg, rgba(16,185,129,0.12), rgba(34,197,235,0.12), rgba(99,102,241,0.12))",
            padding: 18,
            boxShadow: "0 24px 70px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <p style={{ margin: 0, letterSpacing: "0.08em", opacity: 0.7 }}>
                Search the cloud library
              </p>
              <h1
                style={{
                  margin: "4px 0 8px",
                  fontSize: "1.9rem",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                }}
              >
                Find a game, launch in seconds.
              </h1>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                Type a title to filter cloud-ready games. Play directly in your browser with Ninja Gaming's WebRTC player.
              </p>
            </div>
            <Link
              href="/"
              style={{
                color: "#22d3ee",
                textDecoration: "none",
                fontWeight: 800,
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.06)",
              }}
            >
              Back to home
            </Link>
          </div>

          <form
            action="/search"
            method="get"
            style={{
              marginTop: 14,
              display: "grid",
              gridTemplateColumns: "1fr auto",
              gap: 10,
            }}
          >
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search by title..."
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(0,0,0,0.3)",
                color: "#e5e7eb",
                fontSize: 15,
              }}
            />
            <button
              type="submit"
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background:
                  "linear-gradient(120deg, #10b981 0%, #22d3ee 40%, #8b5cf6 100%)",
                color: "#0b1021",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Search
            </button>
          </form>

          {!q && (
            <p style={{ marginTop: 8, color: "#cbd5e1" }}>
              Pro tip: try "doom", "fighters", or "retro".
            </p>
          )}
          {q && games.length === 0 && (
            <p style={{ marginTop: 8, color: "#fca5a5" }}>
              No games found for "{q}".
            </p>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 14,
          }}
        >
          {games.map((g: any) => {
            const image =
              g.thumbnailUrl ||
              g.imageUrls?.[0] ||
              "/img/trending/trend-1.jpg";
            const id = g.gameId || g._id?.toString();

            return (
              <article
                key={id}
                style={{
                  borderRadius: 14,
                  overflow: "hidden",
                  border: "1px solid rgba(255,255,255,0.06)",
                  background: "rgba(255,255,255,0.02)",
                  boxShadow: "0 16px 40px rgba(0,0,0,0.4)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    paddingTop: "62%",
                    backgroundImage: `url(${image})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.55) 100%)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 10,
                      left: 10,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 10px",
                      borderRadius: 10,
                      background: "rgba(0,0,0,0.55)",
                      color: "#e2e8f0",
                      fontWeight: 700,
                      fontSize: 12,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#22c55e",
                      }}
                    />
                    Cloud
                  </div>
                </div>
                <div style={{ padding: "12px 14px", display: "grid", gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 16 }}>
                    <Link
                      href={`/games/${id}`}
                      style={{
                        color: "#f8fafc",
                        textDecoration: "none",
                      }}
                    >
                      {g.title}
                    </Link>
                  </h3>
                  <p style={{ margin: 0, color: "#cbd5e1", fontSize: 14 }}>
                    {g.shortDescription ?? "Cloud-ready gameplay, instant start."}
                  </p>
                  <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                    <Link
                      href={`/play/${id}`}
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: 10,
                        textAlign: "center",
                        background: "linear-gradient(120deg, #10b981, #22c55e)",
                        color: "#0b1021",
                        fontWeight: 800,
                        textDecoration: "none",
                      }}
                    >
                      Play
                    </Link>
                    <Link
                      href={`/games/${id}`}
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: 10,
                        textAlign: "center",
                        background: "rgba(255,255,255,0.06)",
                        color: "#e5e7eb",
                        fontWeight: 700,
                        textDecoration: "none",
                        border: "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
