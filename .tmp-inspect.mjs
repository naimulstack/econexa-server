import "dotenv/config";
import mongoose from "mongoose";

await mongoose.connect(process.env.DATABASE_URL);
const db = mongoose.connection.db;
const cats = await db
  .collection("categories")
  .find({ isActive: true }, { projection: { name: 1, pricePerKg: 1 } })
  .limit(5)
  .toArray();
const areas = await db
  .collection("areas")
  .find({ isActive: true }, { projection: { name: 1, city: 1 } })
  .limit(5)
  .toArray();
const collections = (await db.listCollections().toArray()).map((c) => c.name);
console.log("categories:", cats);
console.log("areas:", areas);
console.log("collections:", collections);

await mongoose.disconnect();
