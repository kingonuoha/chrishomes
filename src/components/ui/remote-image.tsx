"use client";

import { ImageOff } from "lucide-react";
import { useState, type ReactNode } from "react";
import { mediaProxyPath } from "@/lib/npc/media";
import { cn } from "@/lib/utils";

export interface RemoteImageProps {
  /** Upstream media URL; always rendered through the same-origin media proxy. */
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Skip lazy loading for above-the-fold imagery. */
  priority?: boolean;
  fallback?: ReactNode;
}

/**
 * Renders a live listing image unmodified (`D-003`) through `mediaProxyPath`.
 * Missing or failed media falls back to a neutral `bg-muted` tile.
 */
export function RemoteImage({ src, alt, className, priority = false, fallback }: RemoteImageProps) {
  const [failed, setFailed] = useState(false);
  const proxied = src?.startsWith("/media/") ? src : mediaProxyPath(src);

  if (!proxied || failed) {
    return (
      <div
        className={cn(
          "grid place-items-center bg-muted text-muted-foreground",
          className,
        )}
      >
        {fallback ?? <ImageOff className="size-6" aria-hidden="true" />}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- upstream media is proxied same-origin; next/image remote hosts are forbidden by the data contract.
    <img
      src={proxied}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
