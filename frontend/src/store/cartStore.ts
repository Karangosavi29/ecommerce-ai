import { create } from "zustand";
import toast from "react-hot-toast";
import { AxiosError } from "axios";
import {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "@/api/cart.api";
import type { CartItem, ApiErrorResponse } from "@/types";

interface CartState {
  items: CartItem[];
  isLoading: boolean;
  hasFetched: boolean;
  loadFailed: boolean;
  isMutating: boolean;
  itemCount: number;
  fetchCart: () => Promise<void>;
  addItem: (productId: string, quantity: number) => Promise<boolean>;
  updateItem: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clear: () => Promise<void>;
  reset: () => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  const axiosErr = err as AxiosError<ApiErrorResponse>;
  return axiosErr.response?.data?.message || fallback;
};

const useCartStore = create<CartState>((set, get) => ({
  items: [],
  isLoading: false,
  hasFetched: false,
  loadFailed: false,
  isMutating: false,
  itemCount: 0,

  fetchCart: async () => {
    set({ isLoading: true, loadFailed: false });
    try {
      const res = await getCart();
      const items: CartItem[] = res.data.items ?? [];
      set({
        items,
        itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      });
    } catch (err) {
      // no toast for a background fetch; the cart page shows a retry
      set({ loadFailed: true });
    } finally {
      set({ isLoading: false, hasFetched: true });
    }
  },

  addItem: async (productId, quantity) => {
    set({ isMutating: true });
    try {
      const res = await addToCart(productId, quantity);
      const items: CartItem[] = res.data.items ?? get().items;
      set({
        items,
        itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      });
      toast.success("Added to cart");
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to add to cart"));
      return false;
    } finally {
      set({ isMutating: false });
    }
  },

  updateItem: async (productId, quantity) => {
    try {
      const res = await updateCartItem(productId, quantity);
      const items: CartItem[] = res.data.items ?? get().items;
      set({
        items,
        itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update cart"));
    }
  },

  removeItem: async (productId) => {
    try {
      const res = await removeCartItem(productId);
      const items: CartItem[] = res.data.items ?? get().items;
      set({
        items,
        itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      });
      toast.success("Item removed");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to remove item"));
    }
  },

  // Forget the previous account's cart on sign-out, without touching the server.
  reset: () => set({ items: [], itemCount: 0, hasFetched: false }),

  clear: async () => {
    try {
      await clearCart();
      set({ items: [], itemCount: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to clear cart"));
    }
  },
}));

export default useCartStore;