export const DB_NAME = "ecommerce";

export const FREE_SHIPPING_THRESHOLD = 500;
export const FLAT_SHIPPING_CHARGE = 50;
export const shippingFor = (itemsTotal) => (itemsTotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_CHARGE);