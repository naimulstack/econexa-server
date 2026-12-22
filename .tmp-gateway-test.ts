import http from "node:http";

const APP_PORT = 5001;
const MOCK_PORT = 5999;
const BASE = `http://localhost:${APP_PORT}`;
const API = `${BASE}/api/v1`;
const ORIGIN = "http://localhost:3000";

// Must be set before importing app/config modules.
process.env.BETTER_AUTH_URL = BASE;
process.env.CLIENT_URL = ORIGIN;
process.env.SERVER_URL = BASE;
process.env.SSLCOMMERZ_STORE_ID = "testbox";
process.env.SSLCOMMERZ_STORE_PASSWORD = "qwerty";
process.env.SSLCOMMERZ_IS_SANDBOX = "true";
process.env.SSLCOMMERZ_BASE_URL = `http://localhost:${MOCK_PORT}`;

const { default: connectDB, mongoClient } = await import("./src/config/db.js");
const { default: app } = await import("./src/app.js");
const mongoose = (await import("mongoose")).default;
const { Types } = await import("mongoose");

const sessions = new Map();

const mockGateway = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${MOCK_PORT}`);

  if (req.method === "POST" && url.pathname === "/gwprocess/v4/api.php") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const form = new URLSearchParams(body);
      const tranId = form.get("tran_id") ?? "";
      const amount = Number(form.get("total_amount") ?? "0");
      sessions.set(tranId, { amount, currency: form.get("currency") });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "SUCCESS",
          sessionkey: `session-${tranId}`,
          GatewayPageURL: `http://localhost:${MOCK_PORT}/checkout/${tranId}`,
        }),
      );
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/validator/api/validationserverAPI.php") {
    const valId = url.searchParams.get("val_id") ?? "";
    const storeId = url.searchParams.get("store_id");
    const storePass = url.searchParams.get("store_passwd");

    if (storeId !== "testbox" || storePass !== "qwerty") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "INVALID" }));
      return;
    }

    const match = valId.match(/^VAL-(.+)-(OK|MISMATCH|INVALID)$/);
    const tranId = match?.[1] ?? "";
    const mode = match?.[2] ?? "INVALID";
    const session = sessions.get(tranId);

    if (!session || mode === "INVALID") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "INVALID", tran_id: tranId }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "VALID",
        tran_id: tranId,
        val_id: valId,
        amount: mode === "MISMATCH" ? "1.00" : session.amount.toFixed(2),
        currency: session.currency ?? "BDT",
        card_type: "VISA-SANDBOX",
        bank_tran_id: `BANK-${tranId}`,
        store_id: storeId,
      }),
    );
    return;
  }

  res.writeHead(404);
  res.end("not found");
});

const results = [];
const check = (label, actual, expected) => {
  const ok = expected === undefined ? Boolean(actual) : actual === expected;
  results.push({ label, actual, expected, ok });
  console.log(
    `${ok ? "PASS" : "FAIL"} | ${label} | got ${actual}${expected !== undefined ? ` expected ${expected}` : ""}`,
  );
};

async function api(path, { token, method = "GET", body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let requestBody;
  if (body !== undefined) {
    if (form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      requestBody = new URLSearchParams(body).toString();
    } else {
      headers["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: requestBody,
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, body: json, location: res.headers.get("location") };
}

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
  if (!tokenRes.ok || !body.token) throw new Error("token failed");
  return body.token;
}

let db;
let server;
let testProfileId = null;
let testEmail = null;
const requestIds = [];

try {
  await new Promise((resolve) => mockGateway.listen(MOCK_PORT, resolve));
  await connectDB();
  server = await new Promise((resolve) => {
    const listening = app.listen(APP_PORT, () => resolve(listening));
  });
  db = mongoose.connection.db;

  testEmail = `payflow-${Date.now()}@example.com`;
  const password = "PayFlowTest@123456";
  const signUpRes = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({
      name: "Pay Flow Test Customer",
      email: testEmail,
      password,
    }),
  });
  if (!signUpRes.ok) throw new Error(`sign-up failed: ${await signUpRes.text()}`);

  const token = await signIn(testEmail, password);

  let profile = null;
  for (let attempt = 0; attempt < 15; attempt++) {
    const me = await api("/users/me", { token });
    if (me.status === 200 && me.body?.data?._id) {
      profile = me.body.data;
      break;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!profile) throw new Error("profile not created");
  testProfileId = new Types.ObjectId(profile._id);

  const insertRequest = async (finalFee) => {
    const now = new Date();
    const requestNumber = `ECN-FLOW-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const result = await db.collection("collectionrequests").insertOne({
      requestNumber,
      customerId: testProfileId,
      operatorId: null,
      areaId: new Types.ObjectId(),
      items: [
        {
          categoryId: new Types.ObjectId(),
          categoryNameSnapshot: "Test Plastic",
          unitPriceSnapshot: 20,
          estimatedWeightKg: 2,
          actualWeightKg: 2.5,
          itemFinalFee: finalFee,
          processingStatus: "PENDING",
        },
      ],
      pickupAddress: "Test address, Dhaka",
      preferredDate: now,
      preferredTimeSlot: "MORNING_9_12",
      collectionProofImages: [],
      estimatedFee: finalFee,
      finalFee,
      status: "AWAITING_PAYMENT",
      paymentStatus: "PENDING",
      statusHistory: [],
      assignmentHistory: [],
      createdAt: now,
      updatedAt: now,
    });
    const id = result.insertedId.toString();
    requestIds.push(result.insertedId);
    return id;
  };

  const getRequest = (id) =>
    db.collection("collectionrequests").findOne({ _id: new Types.ObjectId(id) });
  const getPayments = (id) =>
    db
      .collection("payments")
      .find({ requestId: new Types.ObjectId(id) })
      .sort({ createdAt: 1 })
      .toArray();

  // ============================================
  // 1. Successful payment through callback
  // ============================================
  const req1 = await insertRequest(50);

  const init1 = await api("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId: req1 },
  });
  check("initiate req1", init1.status, 201);
  check("initiate returns gateway url", init1.body?.data?.gatewayPageUrl, `http://localhost:${MOCK_PORT}/checkout/${init1.body?.data?.tranId}`);
  check("initiate amount from DB", init1.body?.data?.amount, 50);

  const tran1 = init1.body.data.tranId;
  const firstPayments = await getPayments(req1);
  check("pending payment record created", firstPayments.length, 1);
  check("payment record pending", firstPayments[0].status, "PENDING");

  // Gateway success POST as form-urlencoded (what SSLCommerz sends).
  const success1 = await api("/payments/sslcommerz/success", {
    method: "POST",
    form: true,
    body: { tran_id: tran1, val_id: `VAL-${tran1}-OK`, status: "VALID" },
  });
  check("success callback redirects", success1.status, 303);
  check("success redirects to payment success page", success1.location?.includes(`/payment/success?tran_id=${tran1}&request_id=${req1}`), true);

  const req1After = await getRequest(req1);
  check("request status PAID after verification", req1After.status, "PAID");
  check("request paymentStatus PAID after verification", req1After.paymentStatus, "PAID");
  const payments1After = await getPayments(req1);
  check("payment record PAID", payments1After[0].status, "PAID");
  check("payment valId stored", payments1After[0].valId, `VAL-${tran1}-OK`);
  check("payment paidAt stored", Boolean(payments1After[0].paidAt), true);
  check("request status history has PAID", req1After.statusHistory.some((h) => h.status === "PAID"), true);

  const notif = await db
    .collection("notifications")
    .findOne({ recipientId: testProfileId, relatedRequestId: new Types.ObjectId(req1), type: "PAYMENT_COMPLETED" });
  check("customer payment notification created", Boolean(notif), true);

  // Duplicate callback must remain idempotent.
  const successDup = await api("/payments/sslcommerz/success", {
    method: "POST",
    form: true,
    body: { tran_id: tran1, val_id: `VAL-${tran1}-OK`, status: "VALID" },
  });
  check("duplicate success callback still 303", successDup.status, 303);
  check("duplicate success still marks success", successDup.location?.includes("/payment/success"), true);
  const paidCount = (await getPayments(req1)).filter((p) => p.status === "PAID").length;
  check("only one PAID payment record", paidCount, 1);

  const initAfterPaid = await api("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId: req1 },
  });
  check("cannot initiate again after paid", initAfterPaid.status, 400);

  // ============================================
  // 2. Amount mismatch / invalid verification
  // ============================================
  const req2 = await insertRequest(75);
  const init2 = await api("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId: req2 },
  });
  check("initiate req2", init2.status, 201);
  const tran2 = init2.body.data.tranId;

  const mismatch = await api("/payments/sslcommerz/success", {
    method: "POST",
    body: { tran_id: tran2, val_id: `VAL-${tran2}-MISMATCH`, status: "VALID" },
  });
  check("amount mismatch redirects failed", mismatch.status, 303);
  check("amount mismatch redirect target failed", mismatch.location?.includes("/payment/cancelled?status=failed"), true);
  check("amount mismatch request still AWAITING_PAYMENT", (await getRequest(req2)).status, "AWAITING_PAYMENT");
  check("amount mismatch payment not PAID", (await getPayments(req2))[0].status, "PENDING");

  const invalid = await api("/payments/sslcommerz/success", {
    token,
    method: "POST",
    body: { tran_id: tran2, val_id: `VAL-${tran2}-INVALID`, status: "VALID" },
  });
  check("invalid verification redirects failed", invalid.status, 303);
  check("invalid verification redirect target failed", invalid.location?.includes("/payment/cancelled?status=failed"), true);
  check("invalid verification request still AWAITING_PAYMENT", (await getRequest(req2)).status, "AWAITING_PAYMENT");

  // ============================================
  // 3. Failed / cancelled payment and retry
  // ============================================
  const failCb = await api("/payments/sslcommerz/fail", {
    method: "POST",
    body: { tran_id: tran2, status: "FAILED" },
  });
  check("fail callback redirects", failCb.status, 303);
  check("fail callback redirect target failed", failCb.location?.includes("/payment/cancelled?status=failed"), true);
  const req2AfterFail = await getRequest(req2);
  check("request still AWAITING_PAYMENT after failure", req2AfterFail.status, "AWAITING_PAYMENT");
  check("request paymentStatus PENDING for retry", req2AfterFail.paymentStatus, "PENDING");
  check("failed payment marked FAILED", (await getPayments(req2))[0].status, "FAILED");

  const retryInit = await api("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId: req2 },
  });
  check("retry initiate after failure", retryInit.status, 201);
  const tran2b = retryInit.body.data.tranId;

  const cancelCb = await api("/payments/sslcommerz/cancel", {
    method: "POST",
    body: { tran_id: tran2b, status: "CANCELLED" },
  });
  check("cancel callback redirects", cancelCb.status, 303);
  check("cancel callback redirect target cancelled", cancelCb.location?.includes("/payment/cancelled?status=cancelled"), true);
  const req2AfterCancel = await getRequest(req2);
  check("request still AWAITING_PAYMENT after cancel", req2AfterCancel.status, "AWAITING_PAYMENT");
  check("request paymentStatus still PENDING after cancel", req2AfterCancel.paymentStatus, "PENDING");
  check(
    "cancelled payment marked FAILED",
    (await getPayments(req2)).find((p) => p.tranId === tran2b)?.status,
    "FAILED",
  );

  // ============================================
  // 4. IPN verification success
  // ============================================
  const retryInit2 = await api("/payments/initiate", {
    token,
    method: "POST",
    body: { requestId: req2 },
  });
  check("second retry initiate", retryInit2.status, 201);
  const tran2c = retryInit2.body.data.tranId;

  const ipnRes = await api("/payments/sslcommerz/ipn", {
    method: "POST",
    body: { tran_id: tran2c, val_id: `VAL-${tran2c}-OK`, status: "VALID" },
  });
  check("IPN responds 200", ipnRes.status, 200);
  check("IPN verified response", ipnRes.body?.success, true);
  const req2AfterIpn = await getRequest(req2);
  check("IPN marks request PAID", req2AfterIpn.status, "PAID");
  check("IPN marks paymentStatus PAID", req2AfterIpn.paymentStatus, "PAID");
  check(
    "IPN marks payment record PAID",
    (await getPayments(req2)).find((p) => p.tranId === tran2c)?.status,
    "PAID",
  );

  // ============================================
  // 5. History endpoint shows paid transactions
  // ============================================
  const history = await api("/payments/my", { token });
  check("history endpoint 200", history.status, 200);
  check("history has PAID records", history.body?.data?.some((p) => p.status === "PAID"), true);

  const report = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY ${results.length - report.length}/${results.length} passed`);
  if (report.length > 0) {
    console.log("FAILURES:", report);
    process.exitCode = 1;
  }
} finally {
  server?.close();
  // Cleanup everything created by this test.
  if (db) {
    if (requestIds.length > 0) {
      await db.collection("payments").deleteMany({ requestId: { $in: requestIds } });
      await db
        .collection("notifications")
        .deleteMany({ relatedRequestId: { $in: requestIds } });
      await db.collection("collectionrequests").deleteMany({ _id: { $in: requestIds } });
    }
    if (testProfileId) {
      await db.collection("notifications").deleteMany({ recipientId: testProfileId });
      await db.collection("payments").deleteMany({ customerId: testProfileId });
      await db.collection("collectionrequests").deleteMany({ customerId: testProfileId });
      await db.collection("userprofiles").deleteOne({ _id: testProfileId });
    }
    if (testEmail) {
      const authUser = await db.collection("user").findOne({ email: testEmail });
      if (authUser) {
        await db.collection("session").deleteMany({ userId: authUser._id });
        await db.collection("account").deleteMany({ userId: authUser._id });
        await db.collection("user").deleteOne({ _id: authUser._id });
      }
    }
    console.log("test cleanup complete");
  }
  mockGateway.close();
  await mongoClient.close().catch(() => undefined);
  await mongoose.disconnect().catch(() => undefined);
}
