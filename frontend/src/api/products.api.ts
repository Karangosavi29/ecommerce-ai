import axiosClient from "./axiosClient";
import { fetchAllPages } from "./fetchAll";
import type { ProductQueryParams } from "@/types";

export const getProducts = (params: ProductQueryParams = {}) => {
  if (params.page || params.limit) return axiosClient.get("/products", { params });
  return fetchAllPages("/products", "products", params);
};

export const getCategories = () => {
  return axiosClient.get("/products/categories");
};

export const getProductById = (id: string) => {
  return axiosClient.get(`/products/${id}`);
};