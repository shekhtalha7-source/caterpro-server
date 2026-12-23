// Vercel serverless entry point.
// Vercel wraps this exported Express app as a serverless function
// (no app.listen here - Vercel controls the lifecycle).
// Local development still uses src/server.ts, which calls app.listen().
import app from "../src/app.js";

export default app;
