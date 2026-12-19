import mongoose from "mongoose";
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";

const DB_NAME = "econexa";

export const mongoClient = new MongoClient(env.DATABASE_URL);
export const mongoDb: Db = mongoClient.db(DB_NAME);

const connectDB = async (): Promise<void> => {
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
};

export default connectDB;
