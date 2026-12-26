// Integration tests. Needs a MongoDB replica set and Redis; nothing external is called.
// Run: npm test   (override with TEST_MONGODB_URI). Uses its own database and drops it.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

Object.assign(process.env, {
    ACCESS_TOKEN_SECRET: "test-access",
    REFRESH_TOKEN_SECRET: "test-refresh",
    CORS_ORIGIN: "http://localhost:5173",
    RAZORPAY_KEY_ID: "rzp_test_fake",
    RAZORPAY_KEY_SECRET: "test-secret",
    RAZORPAY_WEBHOOK_SECRET: "test-webhook",
    SHOP_WHATSAPP_NUMBER: "910000000000",
    NODE_ENV: "test",
});

const { default: mongoose } = await import("mongoose");
const { app } = await import("../app.js");
const { razorpay } = await import("../src/utils/razorpay.js");
const { default: redis, queueConnection } = await import("../src/config/redis.js");
const { emailQueue } = await import("../src/queues/email.queue.js");
const { Order } = await import("../src/models/order.model.js");
const { default: Product } = await import("../src/models/product.model.js");
const { default: Coupon } = await import("../src/models/coupon.model.js");
const { default: User } = await import("../src/models/user.model.js");

// Razorpay stubs
let refunds = [];
let razorpayCounter = 0;
let refundShouldFail = false;
razorpay.orders.create = async ({ amount }) => ({ id: `order_${++razorpayCounter}`, amount, currency: "INR" });
razorpay.payments.refund = async (paymentId, { amount }) => {
    if (refundShouldFail) throw new Error("refund down");
    refunds.push({ paymentId, amount });
    return { id: `rfnd_${refunds.length}` };
};

let server;
let base;
let userCount = 0;

before(async () => {
    const uri = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/?replicaSet=rs0";
    await mongoose.connect(uri, { dbName: "ecommerce_test" });
    // Wait for collections and indexes, then empty them (dropping would race index builds).
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
    await redis.flushdb();
    server = app.listen(0);
    base = `http://localhost:${server.address().port}/api/v1`;
});

after(async () => {
    server?.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    await emailQueue.close();
    redis.disconnect();
    queueConnection.disconnect();
});

const call = async (method, path, { body, cookie, headers = {}, raw } = {}) => {
    const res = await fetch(base + path, {
        method,
        headers: { ...(body || raw ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}), ...headers },
        body: raw ?? (body ? JSON.stringify(body) : undefined),
    });
    const json = await res.json();
    const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return { status: res.status, body: json, data: json.data, cookies };
};

const signUp = async () => {
    const email = `user${++userCount}@example.com`;
    const res = await call("POST", "/auth/register", { body: { name: "Test", email, password: "password123" } });
    assert.equal(res.status, 201);
    return { email, cookie: res.cookies, id: res.data.user._id };
};
const makeProduct = (price = 1000, stock = 10) =>
    Product.create({ name: "Item", description: "d", price, stock, category: "mobiles" });
const address = { fullName: "A B", phone: "9999999999", addressLine1: "1 Road", city: "Town", state: "State", pincode: "421308" };
const stockOf = async (p) => (await Product.findById(p._id)).stock;
const sign = (orderId, paymentId) => crypto.createHmac("sha256", "test-secret").update(`${orderId}|${paymentId}`).digest("hex");

const checkout = async (user, product, extra = {}) => {
    await call("DELETE", "/cart/clear", { cookie: user.cookie });
    await call("POST", "/cart/add", { cookie: user.cookie, body: { productId: product.id, qty: 1 } });
    return call("POST", "/orders/create", {
        cookie: user.cookie,
        body: { shippingAddress: address, orderType: "online", paymentMethod: "razorpay", ...extra },
    });
};
const startPayment = async (user, orderId) =>
    (await call("POST", "/payment/create-razorpay-order", { cookie: user.cookie, body: { orderId } })).data;
const verify = (user, orderId, razorpayOrderId, paymentId = "pay_1") =>
    call("POST", "/payment/verify", {
        cookie: user.cookie,
        body: { orderId, razorpayOrderId, razorpayPaymentId: paymentId, razorpaySignature: sign(razorpayOrderId, paymentId) },
    });
const webhook = (event, entity) => {
    const raw = JSON.stringify({ event, payload: { payment: { entity } } });
    const signature = crypto.createHmac("sha256", "test-webhook").update(raw).digest("hex");
    return call("POST", "/payment/webhook", { raw, headers: { "x-razorpay-signature": signature } });
};
const paidOrder = async (user, product) => {
    const orderId = (await checkout(user, product)).data.orderId;
    const { razorpayOrderId } = await startPayment(user, orderId);
    assert.equal((await verify(user, orderId, razorpayOrderId)).status, 200);
    return { orderId, razorpayOrderId };
};

test("a payment for one order cannot pay another", async () => {
    const user = await signUp();
    const cheap = await paidOrder(user, await makeProduct(100));
    const dearId = (await checkout(user, await makeProduct(50000))).data.orderId;
    await startPayment(user, dearId);
    const res = await verify(user, dearId, cheap.razorpayOrderId);
    assert.equal(res.status, 400);
    assert.equal((await Order.findById(dearId)).paymentStatus, "pending");
});

test("cancelling refunds once, and the old payment cannot revive the order", async () => {
    const user = await signUp();
    const product = await makeProduct(1000, 5);
    const { orderId, razorpayOrderId } = await paidOrder(user, product);
    assert.equal(await stockOf(product), 4);
    refunds = [];
    const results = await Promise.all([1, 2, 3, 4].map(() => call("PATCH", `/orders/${orderId}/cancel`, { cookie: user.cookie })));
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    assert.equal(await stockOf(product), 5);
    assert.deepEqual(refunds, [{ paymentId: "pay_1", amount: 100000 }]);

    await verify(user, orderId, razorpayOrderId);
    await webhook("payment.captured", { order_id: razorpayOrderId, id: "pay_1", amount: 100000 });
    const order = await Order.findById(orderId);
    assert.equal(order.orderStatus, "cancelled");
    assert.equal(order.paymentStatus, "refunded");
    assert.equal(await stockOf(product), 5);
    assert.equal(refunds.length, 1);
});

test("a late payment.failed webhook leaves a paid order alone", async () => {
    const user = await signUp();
    const { orderId, razorpayOrderId } = await paidOrder(user, await makeProduct());
    assert.equal((await webhook("payment.failed", { order_id: razorpayOrderId, id: "pay_old" })).status, 200);
    const order = await Order.findById(orderId);
    assert.equal(order.paymentStatus, "paid");
    assert.equal(order.orderStatus, "confirmed");
});

test("a failed attempt can be retried on the same Razorpay order", async () => {
    const user = await signUp();
    const orderId = (await checkout(user, await makeProduct())).data.orderId;
    const first = await startPayment(user, orderId);
    await webhook("payment.failed", { order_id: first.razorpayOrderId, id: "pay_bad" });
    assert.equal((await startPayment(user, orderId)).razorpayOrderId, first.razorpayOrderId);
    assert.equal((await verify(user, orderId, first.razorpayOrderId)).status, 200);
});

test("sold out after payment: cancelled and refunded, retried by an admin if Razorpay fails", async () => {
    const user = await signUp();
    const product = await makeProduct(1000, 1);
    const orderId = (await checkout(user, product)).data.orderId;
    const { razorpayOrderId } = await startPayment(user, orderId);
    await Product.updateOne({ _id: product._id }, { stock: 0 });
    refunds = [];
    refundShouldFail = true;
    assert.equal((await verify(user, orderId, razorpayOrderId)).status, 409);
    let order = await Order.findById(orderId);
    assert.equal(order.orderStatus, "cancelled");
    assert.equal(order.refundStatus, "failed");

    refundShouldFail = false;
    const admin = await signUp();
    await User.updateOne({ _id: admin.id }, { role: "admin" });
    assert.equal((await call("POST", `/orders/admin/${orderId}/refund`, { cookie: admin.cookie })).status, 200);
    order = await Order.findById(orderId);
    assert.equal(order.paymentStatus, "refunded");
    assert.equal(refunds.length, 1);
    assert.equal(await stockOf(product), 0);
});

test("a one-per-user coupon works once, and unpaid checkouts do not use it up", async () => {
    const user = await signUp();
    await Coupon.create({ code: "ONCE", discountType: "flat", discountValue: 100, validUntil: new Date("2099-01-01") });
    const product = await makeProduct(1000);
    assert.equal((await checkout(user, product, { couponCode: "ONCE" })).data.order.discountAmount, 100);
    assert.equal((await Coupon.findOne({ code: "ONCE" })).usedCount, 0);

    await call("POST", "/cart/add", { cookie: user.cookie, body: { productId: product.id, qty: 1 } });
    const body = { shippingAddress: address, orderType: "whatsapp", couponCode: "ONCE" };
    assert.equal((await call("POST", "/orders/create", { cookie: user.cookie, body })).status, 201);
    await call("POST", "/cart/add", { cookie: user.cookie, body: { productId: product.id, qty: 1 } });
    assert.equal((await call("POST", "/orders/create", { cookie: user.cookie, body })).status, 400);
    assert.equal((await Coupon.findOne({ code: "ONCE" })).usedCount, 1);
});

test("parallel WhatsApp checkouts create one order", async () => {
    const user = await signUp();
    const product = await makeProduct(1000, 10);
    await call("POST", "/cart/add", { cookie: user.cookie, body: { productId: product.id, qty: 1 } });
    const body = { shippingAddress: address, orderType: "whatsapp" };
    await Promise.all([1, 2, 3].map(() => call("POST", "/orders/create", { cookie: user.cookie, body })));
    assert.equal(await Order.countDocuments({ user: user.id }), 1);
    assert.equal(await stockOf(product), 9);
});

test("an unpaid online order cannot be moved forward by an admin", async () => {
    const user = await signUp();
    await User.updateOne({ _id: user.id }, { role: "admin" });
    const orderId = (await checkout(user, await makeProduct())).data.orderId;
    const res = await call("PATCH", `/orders/admin/${orderId}/status`, { cookie: user.cookie, body: { orderStatus: "confirmed" } });
    assert.equal(res.status, 400);
});

test("cart and coupon preview use the current server price", async () => {
    const user = await signUp();
    const product = await makeProduct(100);
    await Coupon.create({ code: "TEN", discountType: "percentage", discountValue: 10, validUntil: new Date("2099-01-01") });
    await call("POST", "/cart/add", { cookie: user.cookie, body: { productId: product.id, qty: 1 } });
    await Product.updateOne({ _id: product._id }, { price: 200 });
    assert.equal((await call("GET", "/cart", { cookie: user.cookie })).data.totalPrice, 200);
    const preview = await call("POST", "/coupons/preview", { cookie: user.cookie, body: { code: "TEN", orderValue: 999999 } });
    assert.equal(preview.data.discountAmount, 25); // 10% of 200 + 50 shipping
});

test("requests from another website are refused", async () => {
    const user = await signUp();
    const res = await call("POST", "/auth/logout", { cookie: user.cookie, headers: { origin: "https://evil.example" } });
    assert.equal(res.status, 403);
});

test("login hides which emails exist, and sessions work on two devices", async () => {
    const user = await signUp();
    const unknown = await call("POST", "/auth/login", { body: { email: "nobody@example.com", password: "password123" } });
    const wrong = await call("POST", "/auth/login", { body: { email: user.email, password: "wrong-password" } });
    assert.deepEqual([unknown.status, unknown.body.message], [wrong.status, wrong.body.message]);

    const second = await call("POST", "/auth/login", { body: { email: user.email, password: "password123" } });
    const rotated = await call("POST", "/auth/refresh-token", { cookie: user.cookie });
    assert.equal(rotated.status, 200);
    assert.equal((await call("POST", "/auth/refresh-token", { cookie: user.cookie })).status, 401);
    assert.equal((await call("POST", "/auth/refresh-token", { cookie: second.cookies })).status, 200);
    await call("POST", "/auth/logout", { cookie: rotated.cookies });
    assert.equal((await call("POST", "/auth/refresh-token", { cookie: rotated.cookies })).status, 401);
});

test("page and limit are really applied", async () => {
    const user = await signUp();
    await makeProduct();
    await makeProduct();
    await redis.flushdb();
    const res = await call("GET", "/products?limit=1&page=2");
    assert.equal(res.data.products.length, 1);
    assert.equal(res.data.pagination.page, 2);
    assert.equal((await call("GET", "/orders/my-orders", { cookie: user.cookie })).data.limit, 50);
    assert.equal((await call("GET", "/orders/my-orders?limit=999", { cookie: user.cookie })).status, 400);
});

test("a review updates the product rating", async () => {
    const user = await signUp();
    const product = await makeProduct();
    await paidOrder(user, product);
    assert.equal((await call("POST", `/products/${product.id}/reviews`, { cookie: user.cookie, body: { rating: 4 } })).status, 201);
    const fresh = await Product.findById(product._id);
    assert.deepEqual([fresh.averageRating, fresh.numReviews], [4, 1]);
});

test("errors have one shape", async () => {
    const bad = await call("POST", "/auth/login", { raw: "{bad" });
    assert.deepEqual([bad.status, bad.body.success, bad.body.message], [400, false, "The request body is not valid JSON"]);
    assert.equal((await call("POST", "/auth/register")).status, 400);
    assert.equal((await call("GET", "/nope")).status, 404);
});

test("changing the email needs the current password and a free address", async () => {
    const taken = await signUp();
    const user = await signUp();
    const change = (body) => call("PUT", "/auth/profile", { cookie: user.cookie, body });
    assert.equal((await change({ email: "new@example.com" })).status, 400);
    assert.equal((await change({ email: taken.email, currentPassword: "password123" })).status, 409);
    const res = await change({ email: "new@example.com", currentPassword: "password123" });
    assert.equal(res.data.email, "new@example.com");
});