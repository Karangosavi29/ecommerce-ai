import { Button } from "@/components/ui/button";

// A failed load must never look like "nothing here".
export function LoadError({ what, onRetry = () => window.location.reload() }: { what: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="container flex min-h-[50vh] flex-col items-center justify-center gap-4 py-10 text-center">
      <h1 className="text-xl font-bold">We couldn't load {what}</h1>
      <p className="text-muted-foreground">Check your connection and try again.</p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}