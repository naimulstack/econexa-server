import "dotenv/config";
import mongoose, { Types } from "mongoose";

const BASE = "http://localhost:5000";
const API = `${BASE}/api/v1`;
const ORIGIN = "http://localhost:3000";
const email = `paytest-${Date.now()}@example.com`;
const password = "PayTest@123456";
const name = "Payment Test Customer";

const results = [];
const check = (label, actual, expected) => {
  const ok = expected === undefined ? actual : actual === expected;
  results.push({ label, actual, expected, ok });
  console.log(`${ok ? "PASS" : "FAIL"} | ${label} | got ${actual}${expected !== undefined ? ` expected ${expected}` : ""}`);
};

async function signIn(email, password) {
  const res = await fetch(`${BASE}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`sign-in ${res.status}: ${await res.text()}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const tokenRes = await fetch(`${BASE}/api/auth/token`, {
    headers: { Cookie: cookie, Origin: ORIGIN },
  });
  const body = await tokenRes.json();
  if (!tokenRes.ok || !body.token) throw new Error(`token failed: ${JSON.stringify(body)}`);
  return body.token;
}

async function request(path, { token, method = "GET", body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, body: json, text, location: res.headers.get("location") };
}

await mongoose.connect(process.env.DATABASE_URL, { dbName: "econexa" });
const db = mongoose.connection.db;
let authUserId = null;
let profileId = null;
let requestId = null;

try {
  // 1. Sign up test customer.
  const signUpRes = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ name, email, password }),
  });
  const signUpBody = await signUpRes.text();
  console.log("sign-up:", signUpRes.status, signUpBody.slice(0, 200));
  if (!signUpRes.ok) throw new Error("sign-up failed");

  const userDoc = await db.collection("user").findOne({ email });
  authUserId = userDoc?._id?.toString() ?? null;
  profileId = null;
  console.log("authUserId:", authUserId);

  const token = await signIn(email, password);

  // The profile creation hook may finish just after sign-up; poll /users/me.
  let profile = null;
  for (let attempt = 0; attempt < 15; attempt++) {
    const me = await request("/users/me", { token });
    if (me.status === 200 && me.body?.data?._id) {
      profile = me.body.data;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!profile) throw new Error("test customer profile was not created");
  profileId = profile._id;
  console.log("profileId:", profileId, "profile:", profile);
  console.log(
    "profile by email:",
    await db.collection("userprofiles").findOne({ email }),
  );

  // 2. Insert an AWAITING_PAYMENT request directly (no seed categories/areas exist).
  const requestNumber = `ECN-TEST-${Date.now()}`;
  const now = new Date();
  const insert = await db.collection("collectionrequests").insertOne({
    requestNumber,
    customerId: new Types.ObjectId(profileId),
    operatorId: null,
    areaId: new Types.ObjectId(),
    items: [
      {
        categoryId: new Types.ObjectId(),
        categoryNameSnapshot: "Test Plastic",
        unitPriceSnapshot: 20,
        estimatedWeightKg: 2,
        actualWeightKg: 2.5,
        itemFinalFee: 50,
        processingStatus: "PENDING",
      },
    ],
    pickupAddress: "Test address, Dhaka",
    preferredDate: now,
    preferredTimeSlot: "MORNING_9_12",
    collectionProofImages: [],
    estimatedFee: 40,
    finalFee: 50,
    status: "AWAITING_PAYMENT",
    paymentStatus: "PENDING",
    statusHistory: [
      {
        status: "AWAITING_PAYMENT",
        changedBy: new Types.ObjectId(profileId),
        role: "OPERATOR",
        note: "Final collection fee calculated",
        timestamp: now,
      },
    ],
    assignmentHistory: [],
    createdAt: now,
    updatedAt: now,
  });
  requestId = insert.insertedId.toString();
  console.log("requestId:", requestId);
  console.log(
    "stored request customerId:",
    (await db.collection("collectionrequests").findOne({ _id: insert.insertedId }))?.customerId,
  );
  console.log(
    "stored profile _id:",
    (await db.collection("userprofiles").findOne({ _id: new Types.ObjectId(profileId) }))?._id,
  );

  // 3. Unauthenticated.
  check(
    "initiate unauthenticated",
    (await request("/payments/initiate", { method: "POST", body: { requestId } })).status,
    401,
  );

  // 4. Admin cannot initiate.
  const adminToken = await signIn("admin@econexa.com", "Admin@123456");
  check(
    "initiate as admin",
    (await request("/payments/initiate", { token: adminToken, method: "POST", body: { requestId } })).status,
    403,
  );

  // 5. Strict body rejects client amount.
  const extraAmount = await request("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId, amount: 1 },
  });
  check("initiate with client amount rejected", extraAmount.status, 400);

  // 6. Unknown/not-owned request -> 404.
  const randomId = new Types.ObjectId().toString();
  check(
    "initiate unknown request",
    (await request("/payments/initiate", { token, method: "POST", body: { requestId: randomId } })).status,
    404,
  );

  // 7. Non-payable status -> 400.
  await db.collection("collectionrequests").updateOne(
    { _id: new Types.ObjectId(requestId) },
    { $set: { status: "SCHEDULED", paymentStatus: "UNPAID" } },
  );
  const wrongStatus = await request("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId },
  });
  check("initiate wrong status", wrongStatus.status, 400);

  // 8. Already paid -> 400.
  await db.collection("collectionrequests").updateOne(
    { _id: new Types.ObjectId(requestId) },
    { $set: { status: "PAID", paymentStatus: "PAID" } },
  );
  const alreadyPaid = await request("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId },
  });
  check("initiate already paid", alreadyPaid.status, 400);

  // Restore payable state.
  await db.collection("collectionrequests").updateOne(
    { _id: new Types.ObjectId(requestId) },
    { $set: { status: "AWAITING_PAYMENT", paymentStatus: "PENDING" } },
  );

  // 9. Missing gateway credentials -> 503 (after all ownership/status checks pass).
  const notConfigured = await request("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId },
  });
  check("initiate without gateway config", notConfigured.status, 503);
  console.log("gateway message:", notConfigured.body?.message);

  // 10. Payment history endpoints.
  const history = await request("/payments/my", { token });
  check("payment history", history.status, 200);
  check("payment history is array", Array.isArray(history.body?.data), true);

  const paymentForRequest = await request(`/payments/request/${requestId}`, { token });
  check("payment for request", paymentForRequest.status, 200);
  check("payment for request empty", paymentForRequest.body?.data, null);

  const notOwnedPayment = await request(`/payments/request/${randomId}`, { token });
  check("payment for unknown request", notOwnedPayment.status, 404);

  // 11. Gateway callbacks with unknown tran id redirect safely.
  const successUnknown = await request("/payments/sslcommerz/success", {
    method: "POST",
    body: { tran_id: "UNKNOWN-TRAN", val_id: "UNKNOWN-VAL" },
  });
  check("success callback unknown tran redirects", successUnknown.status, 303);
  check(
    "success callback redirect target",
    successUnknown.location?.includes("payment=failed"),
    true,
  );

  const failUnknown = await request("/payments/sslcommerz/fail", {
    method: "POST",
    body: { tran_id: "UNKNOWN-TRAN" },
  });
  check("fail callback redirects", failUnknown.status, 303);

  const cancelUnknown = await request("/payments/sslcommerz/cancel", {
    method: "POST",
    body: { tran_id: "UNKNOWN-TRAN" },
  });
  check("cancel callback redirects", cancelUnknown.status, 303);
  check(
    "cancel callback redirect target",
    cancelUnknown.location?.includes("payment=cancelled"),
    true,
  );

  const ipnUnknown = await request("/payments/sslcommerz/ipn", {
    method: "POST",
    body: { tran_id: "UNKNOWN-TRAN", status: "FAILED" },
  });
  check("ipn unknown tran responds 200", ipnUnknown.status, 200);

  console.log("\nSUMMARY", results.filter((r) => r.ok).length, "/", results.length, "passed");
} finally {
  if (requestId) {
    await db.collection("payments").deleteMany({ requestId: new Types.ObjectId(requestId) });
    await db.collection("collectionrequests").deleteOne({ _id: new Types.ObjectId(requestId) });
  }
  if (email) {
    for (const collectionName of ["user", "users"]) {
      const user = await db.collection(collectionName).findOne({ email });
      if (user) {
        const uid = user._id;
        await db.collection("session").deleteMany({ userId: uid });
        await db.collection("account").deleteMany({ userId: uid });
        await db.collection(collectionName).deleteOne({ _id: uid });
      }
    }
    await db.collection("userprofiles").deleteOne({ email });
  }
  console.log("cleanup complete");
  await mongoose.disconnect();
}
