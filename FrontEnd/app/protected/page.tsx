// app/protected/page.tsx
"use client";

import { useSession, signIn } from "next-auth/react";

export default function ProtectedPage() {
  const { data: session, status } = useSession();

  if (status === "loading") return <p>Loading...</p>;

  if (!session) {
    return (
      <main>
        <p>You must be signed in to view this page.</p>
        <button onClick={() => signIn("google")}>Sign in</button>
      </main>
    );
  }

  return (
    <main>
      <h1>Protected content</h1>
      <p>Welcome, {session.user?.name}</p>
    </main>
  );
}
