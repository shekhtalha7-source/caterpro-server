
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

const DATABASE_NAME = env.DB_NAME;

let client: MongoClient | null = null;
let dbPromise: Promise<Db> | null = null;

export const connectDB = async (): Promise<Db> => {
  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  if (!dbPromise) {
    client = new MongoClient(env.MONGODB_URI);

    dbPromise = client
      .connect()
      .then((connectedClient) => {
        console.log("MongoDB connected successfully!");

        return connectedClient.db(DATABASE_NAME);
      })
      .catch((error) => {
        client = null;
        dbPromise = null;
        throw error;
      });
  }

  return dbPromise;
};

// Close the pool cleanly (graceful shutdown) - safe to call when never
// connected
export const closeDB = async (): Promise<void> => {
  if (client) {
    const closing = client;
    client = null;
    dbPromise = null;
    await closing.close();
  }
};
