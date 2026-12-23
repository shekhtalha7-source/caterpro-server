
import app from "./app.js";
import { createDatabaseIndexes } from "./config/database-indexes.js";
import { env, validateEnv } from "./config/env.js";
import { closeDB, connectDB } from "./config/mongodb.js";

// Fail fast when required environment variables are missing
// (throws in production, warns in development)
validateEnv();

// Log unexpected errors clearly instead of failing silently
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Promise Rejection:", reason);
  process.exit(1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
  process.exit(1);
});

const startServer = async () => {
  try {
    await connectDB();

    // MongoDB Index (idempotent - safe to run every start)
    const db = await connectDB();

    await createDatabaseIndexes(db);

    const PORT = env.PORT;

    const server = app.listen(PORT, () => {
      console.log(`CaterPro Server is running on port ${PORT}`);
      console.log(`Local URL: http://localhost:${PORT}`);
    });

    // Graceful shutdown: stop accepting new connections, let in-flight
    // requests finish, then close the MongoDB pool. Required for clean
    // deploys / process-manager restarts (SIGTERM) and Ctrl+C (SIGINT).
    const shutdown = (signal: string) => {
      console.log(`${signal} received - shutting down gracefully`);

      const forceExit = setTimeout(() => {
        console.error("Graceful shutdown timed out - forcing exit");
        process.exit(1);
      }, 10_000);
      forceExit.unref();

      server.close(async (closeError) => {
        if (closeError) {
          console.error("Error while closing HTTP server:", closeError);
        }

        try {
          await closeDB();
        } catch (dbError) {
          console.error("Error while closing MongoDB:", dbError);
        }

        clearTimeout(forceExit);
        process.exit(closeError ? 1 : 0);
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
