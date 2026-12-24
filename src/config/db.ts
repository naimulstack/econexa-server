import mongoose from "mongoose";
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

const DB_NAME = "econexa";

export const mongoClient = new MongoClient(env.DATABASE_URL);
export const mongoDb: Db = mongoClient.db(DB_NAME);

let connectionPromise: Promise<void> | null = null;

const connectDB = (): Promise<void> => {
  if (!connectionPromise) {
    connectionPromise = (async () => {
      try {
        await Promise.all([
          mongoose.connect(env.DATABASE_URL, { dbName: DB_NAME }),
          mongoClient.connect(),
        ]);

        console.log(`MongoDB connected successfully (db: ${DB_NAME})`);
      } catch (error) {
        console.error("MongoDB connection failed:", error);
        throw error;
      }
    })().catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  return connectionPromise;
};

export default connectDB;
