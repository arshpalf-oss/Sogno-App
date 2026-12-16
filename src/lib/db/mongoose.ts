import mongoose from "mongoose";
import { getEnv } from "../env";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __sognoMongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__sognoMongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__sognoMongooseCache = cache;

/**
 * Vercel Serverless-safe cached MongoDB Atlas connection.
 * Prevents exhausting Atlas connection pools across warm Lambda invocations.
 */
export async function connectMongo(): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  const uri = getEnv("MONGODB_URI");
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!cache.promise) {
    const dbName = getEnv("MONGODB_DB_NAME", "sogno");
    cache.promise = mongoose
      .connect(uri, {
        dbName,
        bufferCommands: false,
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 30000,
      })
      .then((m) => {
        cache.conn = m;
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        const e = err as { name?: string; code?: string | number; message?: string };
        // Redact any URI/credentials; log only safe diagnostic fields.
        console.error("[mongo] connection failed", {
          name: e?.name,
          code: e?.code,
          hint: e?.message?.includes("ECONNREFUSED") || e?.message?.includes("ENOTFOUND")
            ? "Check MONGODB_URI hostname"
            : e?.message?.includes("auth") || e?.code === 8000 || e?.code === 18
            ? "Check Atlas username/password (URL-encode special chars)"
            : e?.message?.includes("Server selection timed out")
            ? "Check Atlas Network Access IP allowlist (0.0.0.0/0)"
            : "Check MONGODB_URI configuration",
        });
        throw err;
      });
  }

  return cache.promise;
}

/**
 * Executes work in a MongoDB transaction when supported (Atlas replica set),
 * falling back cleanly to non-transactional execution on standalone nodes.
 */
export async function withMongoTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  const conn = await connectMongo();
  const session = await conn.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("Transaction numbers are only allowed on a replica set")) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
