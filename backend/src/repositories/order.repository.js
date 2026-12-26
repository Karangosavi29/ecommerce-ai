import { Order } from "../models/order.model.js";

const findPendingByUser = (userId) =>
    Order.findOne({ user: userId, orderType: "online", orderStatus: "pending", paymentStatus: { $in: ["pending", "failed"] } })
        .sort({ createdAt: -1 });

const findByIdAndUser = (orderId, userId) =>
    Order.findOne({ _id: orderId, user: userId }).select("-razorpaySignature");

const findByIdAdmin = (orderId) =>
    Order.findById(orderId)
        .populate("user", "name email phone address")
        .select("-razorpaySignature");
        
const create = (data, session = null) => Order.create([data], { session }).then((docs) => docs[0]);

const updatePendingOrder = (orderId, data) =>
    Order.findByIdAndUpdate(orderId, { $set: data }, { returnDocument: "after" });

const listByUser = (userId, { skip, limit }) =>
    Order.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).select("-razorpaySignature");

const countByUser = (userId) => Order.countDocuments({ user: userId });

const listAll = (filter, { skip, limit }) =>
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("user", "name email phone").select("-razorpaySignature");

const countAll = (filter) => Order.countDocuments(filter);

// Moves an order only if it is still in the status the caller saw.
const updateStatus = (orderId, from, orderStatus) =>
    Order.findOneAndUpdate({ _id: orderId, orderStatus: from }, { $set: { orderStatus } }, { returnDocument: "after" })
        .select("-razorpaySignature");

// Returns the order as it was *before* cancelling, or null if the filter no longer matches.
const cancelIfMatches = (filter, session) =>
    Order.findOneAndUpdate(filter, { $set: { orderStatus: "cancelled" } }, { returnDocument: "before", session });

const setCouponCounted = (orderId, couponCounted, session) =>
    Order.updateOne({ _id: orderId }, { $set: { couponCounted } }, { session });

const markPaidIfPending = (orderId, payment, session) =>
    Order.findOneAndUpdate(
        { _id: orderId, orderStatus: "pending", paymentStatus: { $in: ["pending", "failed"] } },
        { $set: { paymentStatus: "paid", orderStatus: "confirmed", couponCounted: true, ...payment } },
        { returnDocument: "after", session }
    );

const recordUnfulfillablePayment = (orderId, payment) =>
    Order.findOneAndUpdate(
        { _id: orderId, paymentStatus: { $in: ["pending", "failed"] } },
        { $set: { paymentStatus: "paid", orderStatus: "cancelled", ...payment } },
        { returnDocument: "after" }
    );

const claimRefund = (orderId) =>
    Order.findOneAndUpdate(
        {
            _id: orderId,
            orderStatus: "cancelled",
            paymentStatus: "paid",
            razorpayPaymentId: { $nin: [null, ""] },
            refundStatus: { $nin: ["pending", "initiated"] },
        },
        { $set: { refundStatus: "pending" } },
        { returnDocument: "after" }
    );

const finishRefund = (orderId, data) => Order.updateOne({ _id: orderId }, { $set: data });

const findByRazorpayOrderId = (razorpayOrderId) => Order.findOne({ razorpayOrderId });

// A failed attempt never cancels: the customer can retry, and a paid order is never touched.
const markFailed = (razorpayOrderId) =>
    Order.updateOne({ razorpayOrderId, orderStatus: "pending", paymentStatus: "pending" }, { $set: { paymentStatus: "failed" } });

const setRazorpayOrderIdIfMissing = (orderId, razorpayOrderId) =>
    Order.findOneAndUpdate(
        { _id: orderId, razorpayOrderId: null },
        { $set: { razorpayOrderId } },
        { returnDocument: "after" }
    );


export default {
    findPendingByUser,
    findByIdAndUser,
    findByIdAdmin,
    create,
    updatePendingOrder,
    listByUser,
    countByUser,
    listAll,
    countAll,
    updateStatus,
    cancelIfMatches,
    setCouponCounted,
    markPaidIfPending,
    recordUnfulfillablePayment,
    claimRefund,
    finishRefund,
    findByRazorpayOrderId,
    markFailed,
    setRazorpayOrderIdIfMissing,
};