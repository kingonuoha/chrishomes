"use client";

import { CircleAlert, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { ApiErrorCode, ApiFailure } from "@/types/property";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const FRIENDLY_DESCRIPTIONS: Partial<Record<ApiErrorCode, string>> = {
  UPSTREAM_TIMEOUT: "The live property feed took too long to respond. Please try again.",
  UPSTREAM_UNAVAILABLE: "The live property feed is temporarily unavailable. Please retry shortly.",
  PARSE_ERROR: "We could not read the latest listings from the live feed. Please retry.",
  NOT_FOUND: "This listing is no longer available. Browse another property or retry.",
  INVALID_QUERY: "Some search filters were not valid. Adjust them and try again.",
  PAYMENT_UNAVAILABLE: "Online payments are currently unavailable. Please try again later.",
  ACTION_UNAVAILABLE: "This action is temporarily unavailable. Please try again later.",
};

export interface UpstreamErrorStateProps {
  failure: ApiFailure;
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}

export function UpstreamErrorState({
  failure,
  title = "We couldn’t load live listings",
  description,
  onRetry,
  className,
}: UpstreamErrorStateProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const friendlyDescription =
    description ??
    FRIENDLY_DESCRIPTIONS[failure.error.code] ??
    "Something went wrong while loading live property data.";

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-4 rounded-xl border border-border bg-card p-6 text-left shadow-sm sm:flex-row sm:items-center",
        className,
      )}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
        <CircleAlert className="size-5" aria-hidden="true" />
      </span>
      <div className="flex-1 space-y-1">
        <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{friendlyDescription}</p>
      </div>
      <Button variant="outline" onClick={handleRetry} disabled={isPending} className="shrink-0">
        <RotateCcw className={cn("size-4", isPending && "animate-spin")} aria-hidden="true" />
        {isPending ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}
