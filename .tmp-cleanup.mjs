import "dotenv/config";
import mongoose from "mongoose";

await mongoose.connect(process.env.DATABASE_URL, { dbName: "econexa" });
const db = mongoose.connection.db;

const profiles = await db
  .collection("userprofiles")
  .find({ email: /^paytest-/ })
  .toArray();
console.log("leftover test profiles:", profiles.map((p) => p.email));

const authUsers = await db
  .collection("user")
  .find({ email: /^paytest-/ })
  .toArray();
console.log("leftover auth users:", authUsers.map((u) => u.email));

const profileIds = profiles.map((p) => p._id);
if (profileIds.length > 0) {
  await db.collection("collectionrequests").deleteMany({ customerId: { $in: profileIds } });
  await db.collection("payments").deleteMany({ customerId: { $in: profileIds } });
  await db.collection("notifications").deleteMany({ recipientId: { $in: profileIds } });
  await db.collection("userprofiles").deleteMany({ _id: { $in: profileIds } });
}

const authIds = authUsers.map((u) => u._id);
if (authIds.length > 0) {
  await db.collection("session").deleteMany({ userId: { $in: authIds } });
  await db.collection("account").deleteMany({ userId: { $in: authIds } });
  await db.collection("user").deleteMany({ _id: { $in: authIds } });
}

console.log("cleanup done");
await mongoose.disconnect();
