// app/api/game-sessions/[userId]/[gameId]/route.ts
import { NextResponse } from "next/server";

const baseUrl = process.env.SESSION_SERVICE_BASE_URL?.replace(/\/$/, "");

type Params =
  | { userId?: string; gameId?: string }
  | Promise<{ userId?: string; gameId?: string }>;

export async function GET(_request: Request, context: { params: Params }) {
  const { userId, gameId } = await context.params;

  if (!baseUrl) {
    return NextResponse.json(
      { error: "SESSION_SERVICE_BASE_URL is not configured" },
      { status: 500 }
    );
  }

  if (!userId || !gameId) {
    return NextResponse.json(
      { error: "userId and gameId are required" },
      { status: 400 }
    );
  }

  const sessionUrl = `${baseUrl}/session/${encodeURIComponent(
    userId
  )}/${encodeURIComponent(gameId)}`;

  try {
    const response = await fetch(sessionUrl, { cache: "no-store" });
    if (!response.ok) {
      const message = await response.text();
      return NextResponse.json(
        { error: "Session service error", details: message || response.status },
        { status: response.status }
      );
    }

    const payload = await response.json();
    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to reach session service" },
      { status: 502 }
    );
  }
}
