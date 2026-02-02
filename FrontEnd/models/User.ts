// models/User.ts
import { Schema, model, models, type InferSchemaType } from "mongoose";

const UserSchema = new Schema(
  {
    name: { type: String },
    email: { type: String, required: true, unique: true },
    image: { type: String },
  },
  { timestamps: true }
);

export type IUser = InferSchemaType<typeof UserSchema>;

export const User = models.User || model("User", UserSchema);
