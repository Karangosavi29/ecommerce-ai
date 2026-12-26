import User from "../models/user.model.js";

const findByEmail = (email) => User.findOne({ email });

const findByEmailWithPassword = (email) => User.findOne({ email }).select("+password");

const findById = (id) => User.findById(id);

const findByIdSafe = (id) => User.findById(id).select("-password -refreshTokenHashes");

const create = (data) => User.create(data);

const MAX_SESSIONS = 5;

const addRefreshHash = (id, hash) =>
    User.updateOne({ _id: id }, { $push: { refreshTokenHashes: { $each: [hash], $slice: -MAX_SESSIONS } } });

// Atomic swap: an old token can be exchanged exactly once.
const rotateRefreshHash = (id, oldHash, newHash) =>
    User.updateOne({ _id: id, refreshTokenHashes: oldHash }, { $set: { "refreshTokenHashes.$": newHash } });

const removeRefreshHash = (id, hash) =>
    User.updateOne({ _id: id }, { $pull: { refreshTokenHashes: hash } });

const updateProfile = (id, data) =>
    User.findByIdAndUpdate(id, { $set: data }, { returnDocument: "after", runValidators: true }).select("-password -refreshTokenHashes");

const findAllCustomers = ({ skip, limit }) =>
    User.find({ role: "customer" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("-password -refreshTokenHashes");

const countCustomers = () => User.countDocuments({ role: "customer" });

const findByIdAdmin = (id) => User.findById(id).select("-password -refreshTokenHashes");

export default {
    findByEmail,
    findByEmailWithPassword,
    findById,
    findByIdSafe,
    create,
    addRefreshHash,
    rotateRefreshHash,
    removeRefreshHash,
    updateProfile,
    findAllCustomers,
    countCustomers,
    findByIdAdmin,
};