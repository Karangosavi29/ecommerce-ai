import axiosClient from "./axiosClient";

export const createPaymentOrder = (orderId: string) => {
  return axiosClient.post("/payment/create-razorpay-order", { orderId });
};

export const verifyPayment = (data: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  orderId: string;
}) => {
  return axiosClient.post("/payment/verify", data);
};