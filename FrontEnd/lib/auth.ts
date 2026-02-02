// lib/auth.ts
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { connectDB } from "./mongoose";
import { User } from "@/models/User";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,

  callbacks: {
    // Runs on sign in AND on subsequent JWT refreshes
    async jwt({ token, user }) {
      // Helps debug in your terminal
      console.log("JWT callback - token.email:", token.email, "user:", !!user);

      await connectDB();

      // If `user` exists, this is a fresh login
      if (user && user.email) {
        console.log("JWT callback - user present, upserting in DB");

        const dbUser = await User.findOneAndUpdate(
          { email: user.email },
          {
            $set: {
              name: user.name,
              image: user.image,
            },
          },
          { upsert: true, new: true }
        );

        token.userId = dbUser._id.toString();
      } else if (!token.userId && token.email) {
        // Old session without userId: try to fetch from DB
        console.log(
          "JWT callback - no userId yet, trying to fetch existing user"
        );

        const dbUser = await User.findOne({ email: token.email });
        if (dbUser) {
          token.userId = dbUser._id.toString();
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId;
      }
      return session;
    },
  },
};
