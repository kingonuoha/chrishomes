"use client";

import { useCallback } from "react";
import { toast } from "sonner";

/** Copies the current property URL; no third-party share endpoints (`D-010`). */
export function useShareProperty() {
  return useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar instead.");
    }
  }, []);
}
