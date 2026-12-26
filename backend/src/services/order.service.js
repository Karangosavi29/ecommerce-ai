import mongoose from "mongoose";
import orderRepository from "../repositories/order.repository.js";
import cartRepository from "../repositories/cart.repository.js";
import productRepository from "../repositories/product.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { addOrderConfirmationJob, addOrderShippedJob } from "../queues/email.queue.js";
import { ORDER_STATUS_TRANSITIONS, CANCELLABLE_STATUSES } from "../constants/orderStatus.js";
import couponService from "./coupon.service.js";
import inventoryService from "./inventory.service.js";
import refundService from "./refund.service.js";
import { shippingFor } from "../constants/constants.js";

const buildWhatsAppMessage = (order) => {
  const items = order.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.name}
   Qty : ${item.quantity}
   Price : ₹${item.price.toLocaleString()}
   Total : ₹${(item.price * item.quantity).toLocaleString()}`
    )
    .join("\n\n");

  const a = order.shippingAddress;

  return `🛍️ *NEW ORDER*

━━━━━━━━━━━━━━━━

📦 *Products*

${items}

━━━━━━━━━━━━━━━━

💳 *Payment Summary*
Total Amount : *₹${order.totalAmount.toLocaleString()}*

🚚 *Shipping Address*

👤 ${a.fullName}
🏠 ${a.addressLine1}${a.addressLine2 ? `, ${a.addressLine2}` : ""}
📍 ${a.city}, ${a.state} - ${a.pincode}
📞 ${a.phone}

🆔 Order ID
${order._id}

━━━━━━━━━━━━━━━━
Thank you for shopping with us ❤️`;
};

const buildOrderItemsFromCart = (cart) => {
    for (const item of cart.items) {
        const product = item.product;
        if (!product || !product.isActive) {
            throw new ApiError(400, `Product "${product?.name || "unknown"}" is no longer available`);
        }
        if (product.stock < item.qty) {
            throw new ApiError(400, `Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${item.qty}`);
        }
    }
    return cart.items.map((item) => ({
        product: item.product._id,
        name: item.product.name,
        price: item.product.price,
        quantity: item.qty,
        image: item.product.imageUrl || "",
    }));
};

// The same checkout submitted again reuses the unpaid order. Anything that changes the
// price creates a new order, so an open payment window always matches the order it pays.
const findOrCreatePendingOnlineOrder = async (userId, data) => {
    const existing = await orderRepository.findPendingByUser(userId);
    const signature = (o) => JSON.stringify([
        o.items.map((i) => [String(i.product), i.quantity, i.price]).sort(),
        o.totalAmount,
        o.couponCode ?? null,
    ]);

    if (existing && signature(existing) === signature(data)) {
        return orderRepository.updatePendingOrder(existing._id, {
            shippingAddress: data.shippingAddress,
            notes: data.notes,
        });
    }
    return orderRepository.create({
        ...data, user: userId, orderType: "online", orderStatus: "pending", paymentStatus: "pending",
        couponCounted: false,
    });
};

const createWhatsAppOrder = async (userId, data) => {
    const session = await mongoose.startSession();
    try {
        let order;
        await session.withTransaction(async () => {
            if (!(await cartRepository.takeItems(userId, session))) {
                throw new ApiError(409, "This order is already being placed");
            }
            await inventoryService.reserveStockForItems(data.items, session);
            if (data.couponCode) await couponService.redeem(data.couponCode, userId, session, { enforce: true });
            order = await orderRepository.create({
                ...data, user: userId, orderType: "whatsapp", orderStatus: "confirmed", paymentStatus: "pending",
                couponCounted: Boolean(data.couponCode), whatsappMessageSent: true,
            }, session);
        });
        return order;
    } finally {
        session.endSession();
    }
};

const priceCart = async (userId) => {
    const cart = await cartRepository.findByUserPopulated(userId);
    if (!cart || cart.items.length === 0) throw new ApiError(400, "Cart is empty. Add items before placing an order");

    const items = buildOrderItemsFromCart(cart);
    const itemsTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return { items, itemsTotal, shippingCharge: shippingFor(itemsTotal) };
};

const createOrder = async (userId, userEmail, userName, { shippingAddress, orderType, paymentMethod, notes, couponCode }) => {
    if (orderType === "online" && paymentMethod !== "razorpay") {
        throw new ApiError(400, "For online orders, paymentMethod must be 'razorpay'");
    }
    const shopNumber = process.env.SHOP_WHATSAPP_NUMBER;
    if (orderType === "whatsapp" && !shopNumber) {
        throw new ApiError(503, "WhatsApp ordering is not set up yet. Please pay online.");
    }

    const { items, itemsTotal, shippingCharge } = await priceCart(userId);
    const coupon = couponCode
        ? await couponService.quoteCoupon(couponCode, userId, itemsTotal + shippingCharge)
        : { couponCode: null, discountAmount: 0 };
    const totalAmount = Math.round((itemsTotal + shippingCharge - coupon.discountAmount) * 100) / 100;

    const data = {
        items, shippingAddress, itemsTotal, shippingCharge, totalAmount, notes: notes || "", ...coupon,
        paymentMethod: orderType === "whatsapp" ? "whatsapp_cod" : "razorpay",
    };

    if (orderType === "whatsapp") {
        const order = await createWhatsAppOrder(userId, data);
        addOrderConfirmationJob({ to: userEmail, name: userName, orderId: order._id, items: order.items, totalAmount });
        const whatsappUrl = `https://wa.me/${shopNumber}?text=${encodeURIComponent(buildWhatsAppMessage(order))}`;
        return { order, orderId: order._id, whatsappUrl, isWhatsApp: true };
    }

    // Online orders are confirmed (and emailed) only after payment.
    if (totalAmount < 1) throw new ApiError(400, "The amount to pay online must be at least ₹1");
    const order = await findOrCreatePendingOnlineOrder(userId, data);
    return { order, orderId: order._id, isWhatsApp: false };
};

const paginate = (total, page, limit) => ({ total, page, pages: Math.ceil(total / limit) });

const getMyOrders = async (userId, page, limit) => {
    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
        orderRepository.listByUser(userId, { skip, limit }),
        orderRepository.countByUser(userId),
    ]);
    return { orders, total, page, limit, pagination: paginate(total, page, limit) };
};

const getOrderById = async (orderId, userId) => {
    const order = await orderRepository.findByIdAndUser(orderId, userId);
    if (!order) throw new ApiError(404, "Order not found");
    return order;
};

// Cancels once, however many requests arrive, then restocks, frees the coupon and refunds.
const cancelAndSettle = async (filter) => {
    const session = await mongoose.startSession();
    let before;
    try {
        await session.withTransaction(async () => {
            before = await orderRepository.cancelIfMatches(filter, session);
            if (!before) return;
            // Stock is held by WhatsApp orders from the start, online orders only once paid.
            if (before.orderType === "whatsapp" || before.paymentStatus === "paid") {
                await inventoryService.restockItems(before.items, session);
            }
            if (before.couponCode && (before.couponCounted ?? true)) {
                await couponService.releaseCoupon(before.couponCode, session);
                await orderRepository.setCouponCounted(before._id, false, session);
            }
        });
    } finally {
        session.endSession();
    }
    if (before?.paymentStatus === "paid") await refundService.refundOrder(before._id);
    return before;
};

const cancelOrder = async (orderId, userId) => {
    const cancelled = await cancelAndSettle({ _id: orderId, user: userId, orderStatus: { $in: CANCELLABLE_STATUSES } });
    const order = await getOrderById(orderId, userId);
    if (!cancelled) throw new ApiError(400, `Order cannot be cancelled at '${order.orderStatus}' stage`);
    return order;
};

const getAllOrders = async ({ page, limit, status, orderType }) => {
    const filter = {};
    if (status) filter.orderStatus = status;
    if (orderType) filter.orderType = orderType;
    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
        orderRepository.listAll(filter, { skip, limit }),
        orderRepository.countAll(filter),
    ]);
    return { orders, total, page, pagination: paginate(total, page, limit) };
};

const updateOrderStatus = async (orderId, newStatus) => {
    const order = await orderRepository.findByIdAdmin(orderId);
    if (!order) throw new ApiError(404, "Order not found");

    const from = order.orderStatus;
    if (!(ORDER_STATUS_TRANSITIONS[from] || []).includes(newStatus)) {
        throw new ApiError(400, `Cannot move order from '${from}' to '${newStatus}'`);
    }

    if (newStatus === "cancelled") {
        if (!(await cancelAndSettle({ _id: orderId, orderStatus: from }))) {
            throw new ApiError(409, "The order changed. Refresh and try again.");
        }
        return orderRepository.findByIdAdmin(orderId);
    }

    if (order.orderType === "online" && order.paymentStatus !== "paid") {
        throw new ApiError(400, "This online order has not been paid. It can only be cancelled.");
    }
    const updated = await orderRepository.updateStatus(orderId, from, newStatus);
    if (!updated) throw new ApiError(409, "The order changed. Refresh and try again.");
    if (newStatus === "shipped" && order.user) {
        addOrderShippedJob({ to: order.user.email, name: order.user.name, orderId: order._id });
    }
    return updated;
};

const retryRefund = async (orderId) => {
    await refundService.refundOrder(orderId);
    const order = await orderRepository.findByIdAdmin(orderId);
    if (!order) throw new ApiError(404, "Order not found");
    if (order.paymentStatus !== "refunded") {
        throw new ApiError(502, "The refund could not be started. Check the Razorpay dashboard.");
    }
    return order;
};

const getOrderByIdAdmin = async (orderId) => {
    const order = await orderRepository.findByIdAdmin(orderId);
    if (!order) throw new ApiError(404, "Order not found");
    return order;
};

export default { createOrder, priceCart, retryRefund, getMyOrders, getOrderById, cancelOrder, getAllOrders, updateOrderStatus, getOrderByIdAdmin };