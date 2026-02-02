// lib/users.ts
import clientPromise from "./mongodb";
import type { Db } from "mongodb";
import type { User } from "./types";

async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db();
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDb();
  return db.collection<User>("users").findOne({ email });
}

export async function getOrCreateUser(params: {
  email: string;
  name?: string | null;
  image?: string | null;
}): Promise<User> {
  const db = await getDb();
  const users = db.collection<User>("users");

  const existing = await users.findOne({ email: params.email });
  if (existing) {
    return existing;
  }

  const now = new Date();
  const newUser: User = {
    email: params.email,
    name: params.name ?? "",
    image: params.image ?? undefined,
    createdAt: now,
    updatedAt: now,
  };

  const result = await users.insertOne(newUser);
  return { ...newUser, _id: result.insertedId };
}
