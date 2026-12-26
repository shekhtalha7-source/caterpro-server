
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

const DATABASE_NAME = env.DB_NAME;

let client: MongoClient | null = null;
let dbPromise: Promise<Db> | null = null;

/**
 * Connect to MongoDB and return the database instance.
 */
export const connectDB = async (): Promise<Db> => {
  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  if (!dbPromise) {
    client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });

    dbPromise = client
      .connect()
      .then((connectedClient) => {
        console.log("MongoDB connected successfully!");

        return connectedClient.db(DATABASE_NAME);
      })
      .catch(async (error: unknown) => {
        const failedClient = client;

        client = null;
        dbPromise = null;

        if (failedClient) {
          await failedClient.close().catch(() => undefined);
        }

        throw error;
      });
  }

  return dbPromise;
};

/**
 * Return the active MongoDB client.
 * Required for MongoDB sessions and transactions.
 */
export const getMongoClient = async (): Promise<MongoClient> => {
  await connectDB();

  if (!client) {
    throw new Error("MongoDB client is not initialized");
  }

  return client;
};

/**
 * Close MongoDB connection safely.
 */
export const closeDB = async (): Promise<void> => {
  if (!client) {
    return;
  }

  const closingClient = client;

  client = null;
  dbPromise = null;

  await closingClient.close();

  console.log("MongoDB connection closed successfully!");
};
