// lib/games.ts
import clientPromise from "./mongodb";
import type { Db } from "mongodb";
import type { Game } from "./types";

async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(); // DB name comes from MONGODB_URI
}

export async function getAllGames(): Promise<Game[]> {
  const db = await getDb();
  return db.collection<Game>("games").find({}).toArray();
}

export async function searchGames(query: string): Promise<Game[]> {
  const db = await getDb();

  if (!query) {
    return getAllGames();
  }

  const regex = new RegExp(query, "i");

  return db
    .collection<Game>("games")
    .find({
      $or: [
        { title: regex },
        { shortDescription: regex },
        { description: regex },
      ],
    })
    .toArray();
}

export async function getGameByGameId(gameId: string): Promise<Game | null> {
  const db = await getDb();
  return db.collection<Game>("games").findOne({ gameId });
}
