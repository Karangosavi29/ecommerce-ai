import mongoose from "mongoose";
import orderRepository from "../repositories/order.repository.js";
import cartRepository from "../repositories/cart.repository.js";
import userRepository from "../repositories/user.repository.js";
import productRepository from "../repositories/product.repository.js";
import inventoryService from "./inventory.service.js";
import couponService from "./coupon.service.js";
import refundService from "./refund.service.js";
import { razorpay } from "../utils/razorpay.js";
import { verifySignature } from "../utils/verifyRazorpaySignature.js";
import { ApiError } from "../utils/ApiError.js";
import { addOrderConfirmationJob, addPaymentSuccessJob } from "../queues/email.queue.js";

const toResponse = (order, amount) => ({
    razorpayOrderId: order.razorpayOrderId,
    amount,
    currency: "INR",
    orderId: order._id,
    keyId: process.env.RAZORPAY_KEY_ID,
});

const createRazorpayOrder = async (orderId, userId) => {
    const order = await orderRepository.findByIdAndUser(orderId, userId);
    if (!order) throw new ApiError(404, "Order not found");
    if (order.orderType !== "online") throw new ApiError(400, "This order is not eligible for online payment");
    if (order.orderStatus !== "pending" || !["pending", "failed"].includes(order.paymentStatus)) {
        throw new ApiError(400, "Payment already processed for this order");
    }

    // Check again right before charging: stock or the coupon may have run out.
    for (const item of order.items) {
        const product = await productRepository.findById(item.product);
        if (!product?.isActive || product.stock < item.quantity) {
            throw new ApiError(409, `"${item.name}" no longer has enough stock`);
        }
    }
    if (order.couponCode) {
        await couponService.validateCoupon(order.couponCode, userId, order.itemsTotal + order.shippingCharge);
    }

    const amount = Math.round(order.totalAmount * 100);
    // One Razorpay order per order: retries and second tabs reuse it, so no payment is ever orphaned.
    if (order.razorpayOrderId) return toResponse(order, amount);

    const razorpayOrder = await razorpay.orders.create({
        amount,
        currency: "INR",
        receipt: `receipt_${order._id}`,
        notes: { orderId: order._id.toString(), userId: userId.toString() },
    });

    const saved = await orderRepository.setRazorpayOrderIdIfMissing(order._id, razorpayOrder.id);
    return toResponse(saved ?? (await orderRepository.findByIdAndUser(orderId, userId)), amount);
};

// Money arrived for an order we cannot fulfil: record it, cancel, and send it back.
const refundUnfulfillable = async (orderId, payment) => {
    const claimed = await orderRepository.recordUnfulfillablePayment(orderId, payment);
    if (claimed) await refundService.refundOrder(orderId);
    return orderRepository.findByIdAdmin(orderId);
};

// Single source of truth for "a payment succeeded", used by verifyPayment and the webhook.
// Safe to call any number of times: only a pending order can ever become paid.
const confirmPayment = async (order, payment) => {
    const session = await mongoose.startSession();
    let paid;
    try {
        await session.withTransaction(async () => {
            paid = await orderRepository.markPaidIfPending(order._id, payment, session);
            if (!paid) return;
            await inventoryService.reserveStockForItems(paid.items, session);
            if (paid.couponCode) {
                // The customer has already paid the discounted price, so count it without limits.
                await couponService.redeem(paid.couponCode, paid.user, session, { enforce: false });
            }
        });
    } catch (err) {
        if (err.statusCode !== 409) throw err; // 409 = sold out
        return refundUnfulfillable(order._id, payment);
    } finally {
        session.endSession();
    }

    if (!paid) {
        const current = await orderRepository.findByIdAdmin(order._id);
        const cancelledUnpaid = current.orderStatus === "cancelled" && ["pending", "failed"].includes(current.paymentStatus);
        return cancelledUnpaid ? refundUnfulfillable(order._id, payment) : current;
    }

    await cartRepository.clearItems(paid.user);

    const user = await userRepository.findById(paid.user);
    if (user) {
        const job = { to: user.email, name: user.name, orderId: paid._id, totalAmount: paid.totalAmount };
        addOrderConfirmationJob({ ...job, items: paid.items });
        addPaymentSuccessJob({ ...job, paymentId: payment.razorpayPaymentId });
    }
    return paid;
};

const verifyPayment = async ({ razorpayOrderId, razorpayPaymentId, razorpaySignature, orderId }, userId) => {
    const isValid = verifySignature(`${razorpayOrderId}|${razorpayPaymentId}`, razorpaySignature, process.env.RAZORPAY_KEY_SECRET);
    if (!isValid) throw new ApiError(400, "Payment verification failed: Invalid signature");

    const order = await orderRepository.findByIdAndUser(orderId, userId);
    if (!order) throw new ApiError(404, "Order not found");
    // A valid signature only proves *a* payment. It must belong to this order.
    if (order.razorpayOrderId !== razorpayOrderId) {
        throw new ApiError(400, "Payment verification failed: this payment is for a different order");
    }

    const result = await confirmPayment(order, { razorpayPaymentId, razorpaySignature });
    if (result.orderStatus === "cancelled") {
        const refunded = result.paymentStatus === "refunded";
        throw new ApiError(409, refunded
            ? "This order could not be completed. Your payment is being refunded."
            : "This order could not be completed. Please contact us about your refund.");
    }

    const fresh = result.toObject();
    delete fresh.razorpaySignature;
    return fresh;
};

const handleWebhookEvent = async (event, payment) => {
    if (!payment?.order_id) return;

    if (event === "payment.failed") {
        await orderRepository.markFailed(payment.order_id);
        return;
    }
    if (event !== "payment.captured") return;

    const order = await orderRepository.findByRazorpayOrderId(payment.order_id);
    if (!order) {
        console.error(`Webhook: no order for Razorpay order ${payment.order_id}, payment ${payment.id}`);
        return;
    }
    if (Math.round(order.totalAmount * 100) !== payment.amount) {
        throw new ApiError(400, "Payment amount does not match order total");
    }
    await confirmPayment(order, { razorpayPaymentId: payment.id });
};

export default { createRazorpayOrder, verifyPayment, handleWebhookEvent };