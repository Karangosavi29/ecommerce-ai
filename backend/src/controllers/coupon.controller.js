import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import couponService from "../services/coupon.service.js";
import orderService from "../services/order.service.js";

// Preview-only endpoint — lets the frontend show the discount before checkout,
// WITHOUT reserving usage (that only happens inside order creation).
const previewCoupon = asyncHandler(async (req, res) => {
    // Priced from the server's cart, so the preview always matches what will be charged.
    const { itemsTotal, shippingCharge } = await orderService.priceCart(req.user._id);
    const quote = await couponService.quoteCoupon(req.body.code, req.user._id, itemsTotal + shippingCharge);
    const data = { discountAmount: quote.discountAmount, code: quote.couponCode };
    return res.status(200).json(new ApiResponse(200, data, "Coupon is valid"));
});

const createCoupon = asyncHandler(async (req, res) => {
    const coupon = await couponService.createCoupon(req.body);
    return res.status(201).json(new ApiResponse(201, coupon, "Coupon created successfully"));
});

const updateCoupon = asyncHandler(async (req, res) => {
    const coupon = await couponService.updateCoupon(req.params.id, req.body);
    return res.status(200).json(new ApiResponse(200, coupon, "Coupon updated successfully"));
});

const listCoupons = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const data = await couponService.listCoupons(page, limit);
    return res.status(200).json(new ApiResponse(200, data, "Coupons fetched successfully"));
});

export { previewCoupon, createCoupon, updateCoupon, listCoupons };