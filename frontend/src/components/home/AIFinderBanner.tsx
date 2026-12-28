import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { Button } from "@/components/ui/button";

const EXAMPLE_QUERY = "I need a phone under ₹50,000 with a good camera.";

export function AIFinderBanner() {
  const handleFindProduct = () => {
    window.dispatchEvent(new CustomEvent("open-ai-assistant"));
  };

  return (
    <section className="py-10 sm:py-12">
      <div className="container">
        <SpotlightCard
          spotlightColor="#FFB224"
          intensity={0.22}
          spotlightSize={320}
          className="!rounded-2xl !px-6 !py-10 sm:!px-10 sm:!py-12"
          style={{ "--spotlight-card-surface": "hsl(var(--ink))" } as CSSProperties}
        >
          <div className="relative flex flex-col items-start gap-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold sm:text-3xl">Not sure what to buy?</h2>
              <p className="mt-2 text-sm text-white/85 sm:text-base">
                Tell GIRI what you're looking for and we'll help you choose.
              </p>
              <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-sm italic text-white/90">
                "{EXAMPLE_QUERY}"
              </p>
            </div>

            <Button
              size="lg"
              onClick={handleFindProduct}
              className="w-full shrink-0 gap-1.5 rounded-full bg-marigold text-ink hover:bg-marigold/90 sm:w-auto"
            >
              Find My Product
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}