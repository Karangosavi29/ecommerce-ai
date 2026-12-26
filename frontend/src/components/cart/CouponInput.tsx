import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { AxiosError } from "axios";
import { Tag, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { previewCoupon } from "@/api/coupon.api";
import useCouponStore from "@/store/couponStore";
import type { ApiErrorResponse } from "@/types";

const getErrorMessage = (err: unknown, fallback: string) => {
  const axiosErr = err as AxiosError<ApiErrorResponse>;
  return axiosErr.response?.data?.message || fallback;
};

// The applied coupon lives in the store, so the cart and checkout always show the same one.
export function CouponInput({ orderValue }: { orderValue: number }) {
  const [code, setCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const { coupon, setCoupon, clearCoupon } = useCouponStore();

  const check = async (value: string) => {
    const res = await previewCoupon(value, orderValue);
    setCoupon({ code: res.data.code, discountAmount: res.data.discountAmount });
    return res.data as { code: string; discountAmount: number };
  };

  // Re-price the discount whenever the cart total changes.
  useEffect(() => {
    const applied = useCouponStore.getState().coupon;
    if (!applied || orderValue <= 0) return;
    check(applied.code).catch((err) => {
      clearCoupon();
      toast.error(getErrorMessage(err, "Your coupon no longer applies"));
    });
  }, [orderValue]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setIsChecking(true);
    try {
      const result = await check(code.trim().toUpperCase());
      setCode("");
      toast.success(`Coupon applied. You save ₹${result.discountAmount.toLocaleString("en-IN")}`);
    } catch (err) {
      toast.error(getErrorMessage(err, "Invalid or expired coupon"));
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Coupon code"
            aria-label="Coupon code"
            className="pl-9 uppercase"
          />
        </div>
        <Button type="submit" variant="outline" disabled={isChecking}>
          {isChecking ? "Checking..." : "Apply"}
        </Button>
      </form>

      {coupon && (
        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-success/10 p-2.5 text-xs text-success">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">
            <strong>{coupon.code}</strong> saves you ₹{coupon.discountAmount.toLocaleString("en-IN")}.
          </span>
          <button type="button" onClick={clearCoupon} className="font-semibold underline">
            Remove
          </button>
        </div>
      )}
    </div>
  );
}