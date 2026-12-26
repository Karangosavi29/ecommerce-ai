import orderRepository from "../repositories/order.repository.js";
import { razorpay } from "../utils/razorpay.js";

// Refunds a cancelled, paid order in full. The claim makes sure only one caller talks to
// Razorpay; a failed attempt leaves the order "paid" so an admin can retry it.
// shortcut: a crash mid-call leaves refundStatus "pending"; check the Razorpay dashboard then.
const refundOrder = async (orderId) => {
    const order = await orderRepository.claimRefund(orderId);
    if (!order) return;

    try {
        const refund = await razorpay.payments.refund(order.razorpayPaymentId, {
            amount: Math.round(order.totalAmount * 100),
            notes: { orderId: String(order._id) },
        });
        await orderRepository.finishRefund(order._id, {
            paymentStatus: "refunded",
            refundStatus: "initiated",
            refundId: refund.id,
        });
    } catch (err) {
        console.error(`Refund failed for order ${order._id}:`, err.error?.description || err.message);
        await orderRepository.finishRefund(order._id, { refundStatus: "failed" });
    }
};

export default { refundOrder };