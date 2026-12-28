import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Keep in step with STORE_HOURS in config/contact.ts (10am to 11pm, every day).
const OPENS = 10;
const CLOSES = 23;

const isOpenNow = () => {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format()
  );
  return hour >= OPENS && hour < CLOSES;
};

export function StoreStatus({ className }: { className?: string }) {
  const [open, setOpen] = useState(isOpenNow);

  useEffect(() => {
    const timer = window.setInterval(() => setOpen(isOpenNow()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-medium", className)}>
      <span className={cn("h-2 w-2 rounded-full", open ? "bg-emerald-400" : "bg-marigold")} aria-hidden="true" />
      {open ? "Store open now, until 11 pm" : "Store closed, opens at 10 am"}
    </span>
  );
}