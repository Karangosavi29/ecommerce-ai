import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AxiosError } from "axios";
import Spinner from "@/components/shared/Spinner";
import useCartStore from "@/store/cartStore";
import useCouponStore from "@/store/couponStore";
import { useAuth } from "@/hooks/useAuth";
import { createOrder } from "@/api/orders.api";
import { createPaymentOrder, verifyPayment } from "@/api/payments.api";
import { loadRazorpayScript } from "@/utils/helpers";
import { AddressForm } from "@/components/checkout/AddressForm";
import { OrderMethod } from "@/components/checkout/OrderMethod";
import { CheckoutOrderSummary } from "@/components/checkout/CheckoutOrderSummary";
import { OrderSuccessOverlay } from "@/components/checkout/OrderSuccessOverlay";
import type { ApiErrorResponse, ShippingAddress } from "@/types";

const serverMessage = (err: unknown, fallback: string) =>
  (err as AxiosError<ApiErrorResponse>).response?.data?.message || fallback;

type FormErrors = Partial<Record<keyof ShippingAddress, string>>;

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const items = useCartStore((state) => state.items);
  const clear = useCartStore((state) => state.clear);
  const hasFetched = useCartStore((state) => state.hasFetched);
  const fetchCart = useCartStore((state) => state.fetchCart);

  // Reload so a refresh or a direct visit shows the cart at current prices.
  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const coupon = useCouponStore((state) => state.coupon);
  const clearCoupon = useCouponStore((state) => state.clearCoupon);

  const [address, setAddress] = useState<ShippingAddress>({
    fullName: user?.name || "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isPaying, setIsPaying] = useState(false);

  // Purely presentational — does not change when navigate() fires below.
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handleChange = (field: keyof ShippingAddress, value: string) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
  };

  const FIELD_LABELS: Record<keyof ShippingAddress, string> = {
    fullName: "Full name",
    phone: "Phone number",
    addressLine1: "Address line 1",
    addressLine2: "Address line 2",
    city: "City",
    state: "State",
    pincode: "Pincode",
  };

  const validate = (): boolean => {
    const newErrors: FormErrors = {};
    if (!address.fullName.trim()) newErrors.fullName = "Required";
    if (!/^\d{10}$/.test(address.phone)) newErrors.phone = "Enter a valid 10-digit phone number";
    if (!address.addressLine1.trim()) newErrors.addressLine1 = "Required";
    if (!address.city.trim()) newErrors.city = "Required";
    if (!address.state.trim()) newErrors.state = "Required";
    if (!/^\d{6}$/.test(address.pincode)) newErrors.pincode = "Enter a valid 6-digit pincode";

    setErrors(newErrors);

    const missingFields = Object.keys(newErrors) as (keyof ShippingAddress)[];
    if (missingFields.length > 0) {
      const names = missingFields.map((field) => FIELD_LABELS[field]).join(", ");
      toast.error(`Please check: ${names}`);

      // Scroll to the address form so the person can see the highlighted fields
      document.getElementById("checkout-address-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }

    return missingFields.length === 0;
  };

  const handleRazorpayCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (items.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    setIsPaying(true);
    try {
      // 1. Create the order — backend builds items from the server-side cart
      const orderRes = await createOrder({
        shippingAddress: address,
        orderType: "online",
        paymentMethod: "razorpay",
        couponCode: coupon?.code,
      });
      const { order, orderId } = orderRes.data;
      const realOrderId = orderId ?? order?._id;

      // 2. Create a Razorpay order against it
      const paymentRes = await createPaymentOrder(realOrderId);
      const { razorpayOrderId, amount, currency, keyId } = paymentRes.data;

      // 3. Load Razorpay checkout script
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error("Failed to load payment gateway. Check your connection.");
        setIsPaying(false);
        return;
      }

      // 4. Open Razorpay modal
      const razorpay = new window.Razorpay({
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount,
        currency: currency || "INR",
        name: "GIRIElectronics",
        description: "Order Payment",
        order_id: razorpayOrderId,
        prefill: {
          name: address.fullName,
          contact: address.phone,
          email: user?.email,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              orderId: realOrderId,
            });
            await clear();
            clearCoupon();
            toast.success("Payment successful! Order placed.");
            setSuccessOrderId(realOrderId);
            setShowSuccess(true);
            window.setTimeout(() => {
              navigate(`/orders/${realOrderId}`, { replace: true });
            }, 1400);
          } catch (err) {
            // e.g. sold out while paying: the server says whether a refund has started
            toast.error(serverMessage(err, "We could not confirm your payment. Contact us if money was deducted."), {
              duration: 10000,
            });
            fetchCart();
          } finally {
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => setIsPaying(false),
        },
        theme: { color: "#2563EB" },
      });

      razorpay.open();
    } catch (err) {
      toast.error(serverMessage(err, "Failed to start payment. Please try again."));
      fetchCart();
      setIsPaying(false);
    }
  };

  if (!hasFetched && items.length === 0) return <Spinner fullScreen />;

  if (items.length === 0) {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center py-10">
        <p className="text-muted-foreground">Your cart is empty.</p>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Checkout</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <div id="checkout-address-form">
            <AddressForm address={address} errors={errors} onChange={handleChange} />
          </div>
          <OrderMethod isPaying={isPaying} onRazorpay={handleRazorpayCheckout} />
        </div>

        <CheckoutOrderSummary
          items={items}
          subtotal={subtotal}
          coupon={coupon}
        />
      </div>

      <OrderSuccessOverlay show={showSuccess} orderId={successOrderId ?? undefined} />
    </div>
  );
}