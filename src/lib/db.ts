import mongoose from "mongoose";
import { env } from "@/lib/env";

type ConnectionCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
  var mindvaultMongooseCache: ConnectionCache | undefined;
}

const MONGODB_URI = env.MONGODB_URI;

const cache: ConnectionCache = globalThis.mindvaultMongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.mindvaultMongooseCache = cache;

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;

  if (!cache.promise) {
    cache.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
    });
  }

  try {
    cache.conn = await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }

  return cache.conn;
}

export function dbName(): string {
  return mongoose.connection.name;
}
