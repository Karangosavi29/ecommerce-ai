import cartRepository from "../repositories/cart.repository.js";
import productRepository from "../repositories/product.repository.js";
import { ApiError } from "../utils/ApiError.js";

// The cart shows live product data, so it always matches what checkout will charge.
const getCart = async (userId) => {
    const cart = await cartRepository.findByUserPopulated(userId);
    if (!cart) return { items: [], totalPrice: 0 };

    const items = cart.items
        .filter((item) => item.product)
        .map(({ product, qty }) => ({
            product: product._id,
            name: product.name,
            price: product.price,
            imageUrl: product.imageUrl,
            qty,
            stock: product.stock,
            available: product.isActive && product.stock >= qty,
        }));

    const totalPrice = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { ...cart.toObject({ depopulate: true }), items, totalPrice };
};

const addToCart = async (userId, productId, qty = 1) => {
    const product = await productRepository.findById(productId);
    if (!product || !product.isActive) throw new ApiError(404, "Product not found");
    if (product.stock < qty) throw new ApiError(400, `Only ${product.stock} units available`);

    let cart = await cartRepository.findByUser(userId);
    const existing = cart?.items.find((item) => item.product.toString() === productId);

    if (existing) {
        const newQty = existing.qty + qty;
        if (newQty > product.stock) throw new ApiError(400, `Only ${product.stock} units available`);
        await cartRepository.incrementItemQty(userId, productId, qty);
    } else {
        const item = {
            product:  product._id,
            name:     product.name,
            price:    product.price,
            imageUrl: product.imageUrl,
            qty,
        };
        await cartRepository.pushNewItem(userId, item);
    }

    return getCart(userId);
};

const updateCartItem = async (userId, productId, qty) => {
    const product = await productRepository.findById(productId);
    if (!product) throw new ApiError(404, "Product not found");
    if (qty > product.stock) throw new ApiError(400, `Only ${product.stock} units available`);

    const cart = await cartRepository.findByUser(userId);
    if (!cart) throw new ApiError(404, "Cart not found");

    const exists = cart.items.some((item) => item.product.toString() === productId);
    if (!exists) throw new ApiError(404, "Item not in cart");

    await cartRepository.setItemQty(userId, productId, qty);
    return getCart(userId);
};

const removeCartItem = async (userId, productId) => {
    const cart = await cartRepository.findByUser(userId);
    if (!cart) throw new ApiError(404, "Cart not found");

    await cartRepository.removeItem(userId, productId);
    return getCart(userId);
};

const clearCart = async (userId) => {
    const cart = await cartRepository.findByUser(userId);
    if (!cart) throw new ApiError(404, "Cart not found");

    await cartRepository.clearItems(userId);
};

export default { getCart, addToCart, updateCartItem, removeCartItem, clearCart };