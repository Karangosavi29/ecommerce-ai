import Coupon from "../models/coupon.model.js";

const findByCode = (code) => Coupon.findOne({ code: code.toUpperCase(), isActive: true });

const findById = (id) => Coupon.findById(id);

const create = (data) => Coupon.create(data);

const updateById = (id, data) => Coupon.findByIdAndUpdate(id, data, { returnDocument: "after", runValidators: true });

const findAll = ({ skip, limit }) => Coupon.find().sort({ createdAt: -1 }).skip(skip).limit(limit);

const countAll = () => Coupon.countDocuments();


const findAnyByCode = (code, session) => Coupon.findOne({ code: code.toUpperCase() }).session(session);

const incrementUsageIfAvailable = (couponId, maxUses, session) => {
    const filter = { _id: couponId };
    if (maxUses !== null && maxUses !== undefined) {
        filter.usedCount = { $lt: maxUses };
    }
    return Coupon.findOneAndUpdate(filter, { $inc: { usedCount: 1 } }, { returnDocument: "after", session });
};

const decrementUsage = (code, session) =>
    Coupon.updateOne({ code: code.toUpperCase(), usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });

export default {
    findByCode,
    findAnyByCode,
    findById,
    create,
    updateById,
    findAll,
    countAll,
    incrementUsageIfAvailable,
    decrementUsage,
};