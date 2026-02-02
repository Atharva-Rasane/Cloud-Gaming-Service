// lib/types.ts
import type { ObjectId } from "mongodb";

export type ReviewLink = {
  siteName: string;
  url: string;
};

export type Game = {
  _id?: ObjectId;
  gameId: string; // public ID, not ObjectId (e.g. "chocolate-doom")
  title: string;
  shortDescription: string;
  description: string;
  thumbnailUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  reviewLinks?: ReviewLink[];
};

export type User = {
  _id?: ObjectId;
  email: string;
  name: string;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
};
