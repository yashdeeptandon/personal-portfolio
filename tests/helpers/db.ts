import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";

let mongod: MongoMemoryServer | null = null;

/** Start an in-memory Mongo and connect through the app's own helper. */
export async function startTestDb(): Promise<void> {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.DATABASE_NAME = "portfolio_test";
  await dbConnect();
  // Text search needs the index to exist before the first `$text` query.
  await Blog.init();
}

export async function clearTestDb(): Promise<void> {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
  mongod = null;
}
