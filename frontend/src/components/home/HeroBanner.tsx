import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import BlurText from "@/components/reactbits/BlurText";
import { StoreStatus } from "@/components/shared/StoreStatus";
import { scrollToElement } from "@/utils/scroll";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const MESSAGES = [
  {
    title: "The right product. The right guidance. The right support.",
    text: "Shop genuine products, get honest advice from our team, and visit the store whenever you need us.",
  },
  {
    title: "We're here when you need us.",
    text: "From choosing a product to setup, service and support after you buy, our team is here to help.",
  },
  {
    title: "Buy from people you can come back to.",
    text: "Order online or visit us in person, with local after-sales support.",
  },
];

const ADVANCE_MS = 7000;

// The shelf shows real catalogue products; it is left out when there are none with a photo.
export function HeroBanner({ products }: { products: Product[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  const shelf = products.filter((p) => p.imageUrl).slice(0, 3);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % MESSAGES.length), ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [index, paused, reduceMotion]);

  const message = MESSAGES[index];

  return (
    <section className="bg-ink text-white" aria-label="Welcome">
      <div
        className={cn(
          "container grid items-center gap-10 py-10 sm:py-14",
          shelf.length > 0 && "lg:grid-cols-[1.05fr_1fr]"
        )}
      >
        <div>
          <StoreStatus className="text-white/80" />

          {/* Fixed minimum height so the buttons do not jump between messages */}
          <div className="mt-5 min-h-[14rem] sm:min-h-[12rem]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <h1 className="max-w-xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
                  {reduceMotion ? (
                    message.title
                  ) : (
                    <BlurText text={message.title} trigger="load" delay={45} stepDuration={0.25} blur={8} distance={24} />
                  )}
                </h1>
                <p className="mt-4 max-w-md text-base text-white/75">{message.text}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => scrollToElement(document.getElementById("shop"))}
              className="h-12 rounded-md bg-marigold px-6 text-sm font-bold text-ink transition-transform active:scale-95"
            >
              Shop products
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-store-info"))}
              className="h-12 rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10"
            >
              Visit our store
            </button>
          </div>

          <div className="mt-6 flex items-center gap-1">
            {MESSAGES.map((m, i) => (
              <button
                key={m.title}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show message ${i + 1}`}
                aria-current={i === index}
                className="flex h-8 w-8 items-center justify-center"
              >
                <span className={cn("h-1 rounded-full transition-all", i === index ? "w-6 bg-marigold" : "w-3 bg-white/35")} />
              </button>
            ))}
            {!reduceMotion && (
              <button
                type="button"
                onClick={() => setPaused((v) => !v)}
                aria-label={paused ? "Play messages" : "Pause messages"}
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>

        {shelf.length > 0 && (
          <ul className="grid grid-cols-3 items-end gap-3 border-b-4 border-marigold pb-4">
            {shelf.map((product, i) => (
              <motion.li
                key={product._id}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.12, ease: "easeOut" }}
              >
                <Link to={`/products/${product._id}`} className="group block">
                  <span className="block aspect-[3/4] overflow-hidden rounded-t-full bg-white p-3">
                    <img
                      src={product.imageUrl}
                      alt=""
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </span>
                  <span className="mt-3 block truncate text-sm text-white/75">{product.name}</span>
                  <span className="block font-display text-lg font-bold">₹{product.price.toLocaleString("en-IN")}</span>
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}