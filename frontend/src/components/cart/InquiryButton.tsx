import { MessageCircle } from "lucide-react";
import useCartStore from "@/store/cartStore";
import { buildWhatsAppUrl } from "@/config/contact";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

// Only opens WhatsApp. No order is saved and no stock is held.
export function InquiryButton() {
  const items = useCartStore((state) => state.items);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const url = buildWhatsAppUrl(
    [
      "Hi! I have a question about these products:",
      ...items.map((item) => `- ${item.name} x ${item.qty} (${rupees(item.price)} each)`),
      `Subtotal: ${rupees(subtotal)}`,
    ].join("\n")
  );
  if (!url || items.length === 0) return null;

  return (
    <div className="mt-3">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-success/40 text-sm font-semibold text-success transition-colors hover:bg-success/10"
      >
        <MessageCircle className="h-4 w-4" />
        Ask on WhatsApp
      </a>
      <p className="mt-1.5 text-center text-xs text-muted-foreground">This is an enquiry. It does not place an order.</p>
    </div>
  );
}