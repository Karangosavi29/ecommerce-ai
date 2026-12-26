import Cart from "../models/cart.model.js";

const findByUser = (userId) => Cart.findOne({ user: userId });

const createForUser = (userId) => Cart.create({ user: userId, items: [] });

// Atomic increment if item exists, uses arrayFilters to avoid read-modify-write race
const incrementItemQty = (userId, productId, qtyDelta) =>
    Cart.findOneAndUpdate(
        { user: userId, "items.product": productId },
        { $inc: { "items.$.qty": qtyDelta } },
        { returnDocument: "after" }
    );

const pushNewItem = (userId, item) =>
    Cart.findOneAndUpdate(
        { user: userId },
        { $push: { items: item } },
        { returnDocument: "after", upsert: true }
    );

const setItemQty = (userId, productId, qty) =>
    Cart.findOneAndUpdate(
        { user: userId, "items.product": productId },
        { $set: { "items.$.qty": qty } },
        { returnDocument: "after" }
    );

const removeItem = (userId, productId) =>
    Cart.findOneAndUpdate(
        { user: userId },
        { $pull: { items: { product: productId } } },
        { returnDocument: "after" }
    );

const clearItems = (userId) =>
    Cart.findOneAndUpdate({ user: userId }, { $set: { items: [] } }, { returnDocument: "after" });

// Empties the cart only if it still has items: a second parallel checkout gets null.
const takeItems = (userId, session) =>
    Cart.findOneAndUpdate({ user: userId, "items.0": { $exists: true } }, { $set: { items: [] } }, { session });

const findByUserPopulated = (userId) =>
    Cart.findOne({ user: userId }).populate("items.product", "name price stock imageUrl isActive");

export default {
    findByUser,
    createForUser,
    incrementItemQty,
    pushNewItem,
    setItemQty,
    removeItem,
    clearItems,
    takeItems,
    findByUserPopulated,
};