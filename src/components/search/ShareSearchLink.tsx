"use client";

import { Link2 } from "lucide-react";
import { toast } from "sonner";

export function ShareSearchLink() {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Search link copied");
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar instead.");
    }
  };

  return (
    <section
      aria-labelledby="share-search-heading"
      className="rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <h2 id="share-search-heading" className="flex items-center gap-2 text-base font-bold text-foreground">
        <Link2 className="size-4 text-primary" aria-hidden="true" />
        Share this list
      </h2>
      <p className="mt-1 text-[13px] text-muted-foreground">
        Copy a link to these exact filters and results.
      </p>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <Link2 className="size-4 text-muted-foreground" aria-hidden="true" />
        Copy link
      </button>
    </section>
  );
}
