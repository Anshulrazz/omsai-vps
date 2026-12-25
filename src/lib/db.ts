import mongoose from "mongoose";
import "@/models";

type Cached = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const globalForMongoose = globalThis as unknown as {
  _mongoose?: Cached;
  _seedTriggered?: boolean;
};
const cached: Cached = globalForMongoose._mongoose ?? { conn: null, promise: null };
globalForMongoose._mongoose = cached;

/**
 * Returns a shared Mongoose connection. Re-uses the connection across hot
 * reloads in development and across requests in production.
 */
export async function connectDB() {
  if (cached.conn) return cached.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured. See .env.example.");
  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
  }
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
  if (!globalForMongoose._seedTriggered) {
    globalForMongoose._seedTriggered = true;
    import("@/lib/auto-seed")
      .then(({ ensureDatabaseSeeded }) => ensureDatabaseSeeded())
      .catch((err) => {
        globalForMongoose._seedTriggered = false;
        console.warn("[auto-seed] Background seed skipped:", (err as Error).message);
      });
  }
  return cached.conn;
}
