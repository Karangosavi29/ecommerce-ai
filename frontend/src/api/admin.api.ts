import axiosClient from "./axiosClient";
import { fetchAllPages } from "./fetchAll";

// Analytics
export const getAnalytics        = ()    => axiosClient.get("/admin/analytics");
export const getRevenueAnalytics = ()    => axiosClient.get("/admin/analytics/revenue");

// Orders
export const getAdminOrders      = ()    => fetchAllPages("/orders/admin/all", "orders");
export const updateOrderStatus   = (orderId: string, status: string) =>
    axiosClient.patch(`/orders/admin/${orderId}/status`, { orderStatus: status });
// Products
export const getAdminProducts = () => fetchAllPages("/admin/products", "products");

export const createProduct = (data: FormData) =>
    axiosClient.post("/products", data, {
        headers: { "Content-Type": "multipart/form-data" },
    });

export const updateProduct = (id: string, data: FormData) =>
    axiosClient.put(`/products/${id}`, data, {
        headers: { "Content-Type": "multipart/form-data" },
    });

export const deleteProduct = (id: string) => axiosClient.delete(`/products/${id}`);

// Users
export const retryRefund = (orderId: string) => axiosClient.post(`/orders/admin/${orderId}/refund`);

export const getAdminUsers     = ()               => fetchAllPages("/admin/users", "users");
export const getAdminUserById  = (userId: string) => axiosClient.get(`/admin/users/${userId}`);
export const getAdminOrderById = (orderId: string) => axiosClient.get(`/orders/admin/${orderId}`);