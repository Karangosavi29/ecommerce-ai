import type { ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import ClickSpark from "@/components/reactbits/ClickSpark";

// A short spark that confirms an "Add to cart" tap.
export function AddSpark({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <ClickSpark sparkColor="#FFB224" sparkCount={8} disabled={!!reduceMotion} className={`!h-auto ${className ?? ""}`}>
      {children}
    </ClickSpark>
  );
}