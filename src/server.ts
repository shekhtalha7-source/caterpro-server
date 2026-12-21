
import app from "./app.js";
import { env } from "./config/env.js";

const PORT = env.PORT;

const server = app.listen(PORT, () => {
  console.log(`CaterPro Server is running on port ${PORT}`);
  console.log(`Local URL: http://localhost:${PORT}`);
});

// Handle server errors
server.on("error", (error) => {
  console.error("Server failed to start:", error);
  process.exit(1);
});
