// app/api/seed/route.ts
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { Game } from "@/models/Game";

export async function GET() {
  await connectDB();

  const existing = await Game.findOne({ gameId: "chocolate-doom" });
  if (existing) {
    return NextResponse.json({ ok: true, message: "Already seeded" });
  }

  await Game.create({
    gameId: "chocolate-doom",
    title: "Chocolate Doom",
    shortDescription:
      "A Doom source port that aims to behave like the original DOS Doom.",
    description:
      "Chocolate Doom is a source port of Doom that recreates the experience of the original DOS Doom as closely as possible. It keeps the old-school look, feel, and bugs while running on modern systems.",
    thumbnailUrl: "https://placehold.co/300x200?text=Chocolate+Doom",
    imageUrls: [
      "https://placehold.co/600x400?text=Screenshot+1",
      "https://placehold.co/600x400?text=Screenshot+2",
      "https://placehold.co/600x400?text=Screenshot+3",
    ],
    videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    reviewLinks: [
      {
        siteName: "Example Reviews",
        url: "https://example.com/reviews/chocolate-doom",
      },
      {
        siteName: "Retro Games Hub",
        url: "https://example.com/retro/chocolate-doom",
      },
    ],
  });

  return NextResponse.json({ ok: true, message: "Seeded Chocolate Doom" });
}
