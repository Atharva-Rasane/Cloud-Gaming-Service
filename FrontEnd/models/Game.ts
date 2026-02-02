// models/Game.ts
import { Schema, model, models, type InferSchemaType } from "mongoose";

const ReviewLinkSchema = new Schema(
  {
    siteName: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false }
);

const GameSchema = new Schema(
  {
    gameId: { type: String, required: true, unique: true }, // NOT ObjectId
    title: { type: String, required: true },
    shortDescription: { type: String, required: true },
    description: { type: String, required: true },
    thumbnailUrl: { type: String },
    imageUrls: [{ type: String }],
    videoUrl: { type: String },
    reviewLinks: [ReviewLinkSchema],
  },
  { timestamps: true }
);

export type IGame = InferSchemaType<typeof GameSchema>;

export const Game = models.Game || model("Game", GameSchema);
