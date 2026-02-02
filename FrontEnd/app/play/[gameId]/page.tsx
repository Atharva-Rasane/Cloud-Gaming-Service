// app/play/[gameId]/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import SessionClient from "./SessionClient";

interface PlayPageProps {
  params: { gameId: string } | Promise<{ gameId: string }>;
}

export default async function PlayPage({ params }: PlayPageProps) {
  const { gameId } = await params;

  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    const callbackUrl = `/play/${gameId}`;
    redirect(`/api/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const userId =
    // @ts-expect-error: id might be added in your callbacks
    session.user.id ?? session.user.email ?? "unknown-user";

  return <SessionClient userId={userId} gameId={gameId} />;
}
