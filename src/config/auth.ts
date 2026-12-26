
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { connectDB } from "./mongodb.js";
import { env } from "./env.js";

import {
  hashPassword,
  comparePassword,
} from "../utils/password.js";

const db = await connectDB();

if (!env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET is missing");
}

if (!env.BETTER_AUTH_URL) {
  throw new Error("BETTER_AUTH_URL is missing");
}

export const auth = betterAuth({
  // Backend-এর deployed URL
  baseURL: env.BETTER_AUTH_URL,

  // Backend authentication secret
  secret: env.BETTER_AUTH_SECRET,

  // CaterPro MongoDB database
  database: mongodbAdapter(db),

  // Email and password authentication
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,

    password: {
      hash: hashPassword,

      verify: async ({ password, hash }) => {
        return comparePassword(password, hash);
      },
    },
  },

  // Existing users collection
  user: {
    modelName: "users",

    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },

      isApproved: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },

      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
});
