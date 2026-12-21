
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

const DATABASE_NAME = "caterpro";

let dbPromise: Promise<Db> | null = null;

export const connectDB = async (): Promise<Db> => {
  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  if (!dbPromise) {
    const client = new MongoClient(process.env.MONGODB_URL);

    dbPromise = client
      .connect()
      .then((connectedClient) => {
        console.log("MongoDB connected successfully!");

        return connectedClient.db(DATABASE_NAME);
      })
      .catch((error) => {
        dbPromise = null;
        throw error;
      });
  }

  return dbPromise;
};
