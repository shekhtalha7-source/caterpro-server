
import app from "./app.js";
import { createDatabaseIndexes } from "./config/database-indexes.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/mongodb.js";

const startServer = async () => {
  try {
    await connectDB();
// MongoDB Index
    const db = await connectDB();

await createDatabaseIndexes(db);

    const PORT = env.PORT;

    app.listen(PORT, () => {
      console.log(`CaterPro Server is running on port ${PORT}`);
      console.log(`Local URL: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
