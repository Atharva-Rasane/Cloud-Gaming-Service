// app/page.tsx
import Link from "next/link";
import { connectDB } from "@/lib/mongoose";
import { Game, type IGame } from "@/models/Game";

type GameCard = {
  gameId: string;
  title: string;
  shortDescription: string;
  imageUrl: string;
};

const placeholderCards: GameCard[] = [
  {
    gameId: "placeholder-1",
    title: "Fate / Stay Night",
    shortDescription: "Classic fantasy battleground brought to cloud.",
    imageUrl: "/img/trending/trend-1.jpg",
  },
  {
    gameId: "placeholder-2",
    title: "Code Geass",
    shortDescription: "High stakes strategy, stream-ready.",
    imageUrl: "/img/trending/trend-6.jpg",
  },
  {
    gameId: "placeholder-3",
    title: "Fullmetal Revival",
    shortDescription: "Alchemy action tuned for low latency.",
    imageUrl: "/img/trending/trend-4.jpg",
  },
  {
    gameId: "placeholder-4",
    title: "Monogatari Run",
    shortDescription: "Stylized adventure straight to your browser.",
    imageUrl: "/img/popular/popular-6.jpg",
  },
];

export const placeholderHero: GameCard[] = [
  {
    gameId: "hero-1",
    title: "Cloud Arcadia",
    shortDescription: "Launch instantly. Play anywhere.",
    imageUrl: "/img/hero/hero-1.jpg",
  },
  {
    gameId: "hero-2",
    title: "Edge Fighters",
    shortDescription: "Low-latency battles on demand.",
    imageUrl: "/img/hero/hero-1.jpg",
  },
  {
    gameId: "hero-3",
    title: "Retro Pulse",
    shortDescription: "Classics remixed for streaming.",
    imageUrl: "/img/hero/hero-1.jpg",
  },
];

function selectCards(games: IGame[]): GameCard[] {
  if (!games.length) return placeholderCards;
  return games.map((game) => ({
    gameId: game.gameId,
    title: game.title,
    shortDescription: game.shortDescription,
    imageUrl:
      game.thumbnailUrl ||
      game.imageUrls?.[0] ||
      placeholderCards[game.gameId.length % placeholderCards.length].imageUrl,
  }));
}

function selectHero(games: IGame[]): GameCard[] {
  if (!games.length) return placeholderHero;
  const picked = games.slice(0, 3).map((game, idx) => ({
    gameId: game.gameId,
    title: game.title,
    shortDescription: game.shortDescription,
    imageUrl:
      game.imageUrls?.[0] ||
      game.thumbnailUrl ||
      placeholderHero[idx % placeholderHero.length].imageUrl,
  }));

  while (picked.length < 3) {
    picked.push(placeholderHero[picked.length]);
  }
  return picked.slice(0, 3);
}

export default async function HomePage() {
  await connectDB();
  const games: IGame[] = await Game.find({}).lean();

  const heroSlides = selectHero(games);
  const cards = selectCards(games);

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 20% 20%, rgba(99,102,241,0.10), transparent 30%), radial-gradient(circle at 80% 0%, rgba(34,197,94,0.10), transparent 26%), #060814",
        color: "#e5e7eb",
        fontFamily: '"Saira", "Mulish", system-ui, -apple-system, sans-serif',
        paddingBottom: 64,
      }}
    >
      <section
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "28px 20px 18px",
          display: "grid",
          gridTemplateColumns: "1.1fr 0.9fr",
          gap: 20,
          alignItems: "stretch",
        }}
      >
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 18,
            background:
              "linear-gradient(135deg, rgba(16,185,129,0.16), rgba(34,197,235,0.14), rgba(99,102,241,0.16))",
            border: "1px solid rgba(255,255,255,0.06)",
            padding: 28,
            boxShadow: "0 24px 70px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 25% 20%, rgba(255,255,255,0.12), transparent 35%), radial-gradient(circle at 75% 10%, rgba(59,130,246,0.18), transparent 35%)",
              opacity: 0.8,
            }}
          />
          <div style={{ position: "relative", zIndex: 1, maxWidth: 560 }}>
            <p style={{ margin: 0, letterSpacing: "0.08em", opacity: 0.7 }}>
              Cloud-first library
            </p>
            <h1
              style={{
                margin: "6px 0 10px",
                fontSize: "2.4rem",
                lineHeight: 1.05,
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              Ninja Gaming: zero-download play with cinematic fidelity.
            </h1>
            <p style={{ margin: "0 0 18px", color: "#cbd5e1", fontSize: 15 }}>
              Spin up cloud sessions in seconds. Stream your library with crisp
              frames, low latency input, and a sleek WebRTC-powered player.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link
                href={`/play/${heroSlides[0]?.gameId ?? "hero-1"}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 16px",
                  borderRadius: 12,
                  background:
                    "linear-gradient(120deg, #10b981 0%, #22d3ee 40%, #8b5cf6 100%)",
                  color: "#0b1021",
                  fontWeight: 800,
                  textDecoration: "none",
                  boxShadow: "0 16px 35px rgba(16,185,129,0.35)",
                }}
              >
                Play instantly
                <span style={{ fontWeight: 900, fontSize: 16 }}>→</span>
              </Link>
              <Link
                href="/search"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#e2e8f0",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Browse library
              </Link>
            </div>
          </div>
          <div
            style={{
              position: "absolute",
              right: 18,
              bottom: 12,
              width: 240,
              aspectRatio: "4 / 5",
              borderRadius: 18,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.45)",
              background: "#02040a",
            }}
          >
            <img
              src={heroSlides[0]?.imageUrl ?? "/img/hero/hero-1.jpg"}
              alt={heroSlides[0]?.title ?? "Featured"}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: 12,
          }}
        >
          {heroSlides.map((item, idx) => (
            <article
              key={item.gameId + idx}
              style={{
                position: "relative",
                borderRadius: 16,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.08)",
                background: "#0b1021",
                minHeight: 140,
                display: "grid",
                gridTemplateColumns: "1.3fr 1fr",
              }}
            >
              <div
                style={{
                  position: "relative",
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 10,
                  zIndex: 1,
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 10px",
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.06)",
                    fontSize: 12,
                    letterSpacing: "0.08em",
                  }}
                >
                  Cloud Ready
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#22c55e",
                      boxShadow: "0 0 0 5px rgba(34,197,94,0.15)",
                    }}
                  />
                </div>
                <h3 style={{ margin: 0, fontSize: 20 }}>{item.title}</h3>
                <p style={{ margin: 0, color: "#cbd5e1", fontSize: 14 }}>
                  {item.shortDescription}
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Link
                    href={`/play/${item.gameId}`}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      background: "rgba(34,197,94,0.16)",
                      color: "#22c55e",
                      fontWeight: 700,
                      textDecoration: "none",
                      border: "1px solid rgba(34,197,94,0.35)",
                    }}
                  >
                    Play
                  </Link>
                  <Link
                    href={`/games/${item.gameId}`}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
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
              <div
                style={{
                  position: "relative",
                  minHeight: "100%",
                  backgroundImage: `url(${item.imageUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  filter: "saturate(1.1)",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(120deg, rgba(6,8,20,0.8) 0%, rgba(6,8,20,0.1) 100%)",
                  }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "12px 20px 0",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 20 }}>Browse the catalog</h2>
          <Link
            href="/search"
            style={{
              color: "#22d3ee",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            View all
          </Link>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 14,
          }}
        >
          {cards.map((card) => (
            <article
              key={card.gameId}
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
                  backgroundImage: `url(${card.imageUrl})`,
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
                    href={`/games/${card.gameId}`}
                    style={{
                      color: "#f8fafc",
                      textDecoration: "none",
                    }}
                  >
                    {card.title}
                  </Link>
                </h3>
                <p style={{ margin: 0, color: "#cbd5e1", fontSize: 14 }}>
                  {card.shortDescription}
                </p>
                <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                  <Link
                    href={`/play/${card.gameId}`}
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
                    href={`/games/${card.gameId}`}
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
          ))}
        </div>
      </section>
    </main>
  );
}
