import couponRepository from "../repositories/coupon.repository.js";
import { Order } from "../models/order.model.js";
import { ApiError } from "../utils/ApiError.js";

// Orders that have really used a coupon: paid online, or placed over WhatsApp, and not cancelled.
const countUserUses = (userId, couponCode, session = null) =>
    Order.countDocuments({
        user: userId,
        couponCode,
        orderStatus: { $ne: "cancelled" },
        $or: [{ paymentStatus: "paid" }, { orderType: "whatsapp" }],
    }).session(session);

const validateCoupon = async (code, userId, orderValue) => {
    const coupon = await couponRepository.findByCode(code);
    if (!coupon) throw new ApiError(404, "Invalid coupon code");

    const now = new Date();
    if (now < coupon.validFrom || now > coupon.validUntil) {
        throw new ApiError(400, "This coupon has expired or is not yet active");
    }

    if (orderValue < coupon.minOrderValue) {
        throw new ApiError(400, `This coupon requires a minimum order value of ₹${coupon.minOrderValue}`);
    }

    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
        throw new ApiError(400, "This coupon has reached its usage limit");
    }

    const userUsageCount = await countUserUses(userId, coupon.code);
    if (userUsageCount >= coupon.maxUsesPerUser) {
        throw new ApiError(400, "You have already used this coupon");
    }

    return coupon;
};

const calculateDiscount = (coupon, orderValue) => {
    let discount;
    if (coupon.discountType === "percentage") {
        discount = (orderValue * coupon.discountValue) / 100;
        if (coupon.maxDiscountAmount !== null) {
            discount = Math.min(discount, coupon.maxDiscountAmount);
        }
    } else {
        discount = coupon.discountValue;
    }
    return Math.round(Math.min(discount, orderValue) * 100) / 100; // whole paise, never above the order
};


// Checks the coupon and prices the discount without consuming a use.
const quoteCoupon = async (code, userId, orderValue) => {
    const coupon = await validateCoupon(code, userId, orderValue);
    return { couponCode: coupon.code, discountAmount: calculateDiscount(coupon, orderValue) };
};

// Consumes one use inside the caller's transaction. Incrementing first locks the coupon,
// so parallel orders queue up and each sees the ones before it.
const redeem = async (code, userId, session, { enforce }) => {
    const coupon = await couponRepository.findAnyByCode(code, session);
    if (!coupon) return;
    const reserved = await couponRepository.incrementUsageIfAvailable(coupon._id, enforce ? coupon.maxUses : null, session);
    if (!reserved) throw new ApiError(400, "This coupon has just reached its usage limit");
    if (enforce && (await countUserUses(userId, coupon.code, session)) >= coupon.maxUsesPerUser) {
        throw new ApiError(400, "You have already used this coupon");
    }
};

const releaseCoupon = (code, session) => couponRepository.decrementUsage(code, session);

// Admin CRUD
const createCoupon = (data) => couponRepository.create(data);
const updateCoupon = (id, data) => couponRepository.updateById(id, data);
const listCoupons = async (page, limit) => {
    const skip = (page - 1) * limit;
    const [coupons, total] = await Promise.all([
        couponRepository.findAll({ skip, limit }),
        couponRepository.countAll(),
    ]);
    return { coupons, pagination: { total, page, pages: Math.ceil(total / limit) } };
};

export default { validateCoupon, quoteCoupon, redeem, releaseCoupon, calculateDiscount, createCoupon, updateCoupon, listCoupons };