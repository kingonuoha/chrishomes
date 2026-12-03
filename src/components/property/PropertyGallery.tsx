"use client";

import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { mediaProxyPath } from "@/lib/npc/media";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";
import { useModal } from "@/components/ui/use-modal";

export interface PropertyGalleryProps {
  images: string[];
  title: string;
  className?: string;
}

export function PropertyGallery({ images, title, className }: PropertyGalleryProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [current, setCurrent] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const open = openIndex !== null;

  const proxied = images
    .map((image) => (image.startsWith("/media/") ? image : mediaProxyPath(image)))
    .filter((image): image is string => image !== null);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) => {
      setCurrent((index) => (index + delta + proxied.length) % proxied.length);
    },
    [proxied.length],
  );

  useModal(open, close, panelRef);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, step]);

  if (proxied.length === 0) {
    return (
      <section className={cn("overflow-hidden rounded-xl border border-border bg-card p-3 sm:p-4", className)}>
        <div className="grid aspect-[16/10] w-full place-items-center rounded-lg bg-muted text-muted-foreground">
          <span className="flex flex-col items-center gap-2 text-sm">
            <Images className="size-6" aria-hidden="true" />
            No photos provided for this listing
          </span>
        </div>
      </section>
    );
  }

  const openAt = (index: number) => {
    setCurrent(index);
    setOpenIndex(index);
  };

  const single = proxied.length === 1;
  const hasThird = proxied.length > 2;

  return (
    <section
      aria-label="Property photos"
      className={cn("overflow-hidden rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4", className)}
    >
      <div className="hidden gap-2 md:grid md:grid-cols-[1.7fr_1fr] md:grid-rows-2 md:h-[440px]">
        <button
          type="button"
          onClick={() => openAt(0)}
          className={cn(
            "group relative overflow-hidden rounded-lg bg-muted",
            single ? "md:col-span-2 md:row-span-2" : "md:row-span-2",
          )}
          aria-label={`Open photo 1 of ${proxied.length}`}
        >
          <RemoteImage
            src={images[0]}
            alt={`${title} — photo 1`}
            priority
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-forest/85 px-3 py-1.5 text-xs font-semibold text-forest-foreground">
            <Images className="size-3.5" aria-hidden="true" />1 / {proxied.length}
          </span>
        </button>

        {!single ? (
          <button
            type="button"
            onClick={() => openAt(1)}
            className={cn(
              "group relative overflow-hidden rounded-lg bg-muted",
              hasThird ? "" : "md:row-span-2",
            )}
            aria-label={`Open photo 2 of ${proxied.length}`}
          >
            <RemoteImage
              src={images[1]}
              alt={`${title} — photo 2`}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            />
          </button>
        ) : null}

        {hasThird ? (
          <button
            type="button"
            onClick={() => openAt(2)}
            className="group relative overflow-hidden rounded-lg bg-muted"
            aria-label={`Open photo 3 of ${proxied.length}`}
          >
            <RemoteImage
              src={images[2]}
              alt={`${title} — photo 3`}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            />
            {proxied.length > 3 ? (
              <span className="absolute inset-0 grid place-items-center bg-forest/80 text-lg font-bold text-forest-foreground">
                +{proxied.length - 3}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>

      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto md:hidden">
        {proxied.map((image, index) => (
          <button
            key={`${image}-${index}`}
            type="button"
            onClick={() => openAt(index)}
            className="relative aspect-[4/3] w-full shrink-0 snap-center overflow-hidden rounded-lg bg-muted"
            aria-label={`Open photo ${index + 1} of ${proxied.length}`}
          >
            <RemoteImage
              src={images[index]}
              alt={`${title} — photo ${index + 1}`}
              priority={index === 0}
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-forest/85 px-2.5 py-1 text-xs font-semibold text-forest-foreground">
              {index + 1} / {proxied.length}
            </span>
          </button>
        ))}
      </div>

      {open
        ? createPortal(
            <div className="fixed inset-0 z-[120] bg-forest" aria-hidden={false}>
              <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label={`${title} photo viewer`}
                tabIndex={-1}
                className="flex h-full flex-col text-forest-foreground focus-visible:outline-none"
              >
                <div className="flex items-center justify-between gap-4 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
                  <p className="text-sm font-semibold" aria-live="polite">
                    {current + 1} / {proxied.length}
                  </p>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close photo viewer"
                    className="grid size-11 place-items-center rounded-full border border-forest-foreground/35 bg-forest-foreground/10 transition-colors hover:bg-forest-foreground/20"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous photo"
                    disabled={proxied.length < 2}
                    className="absolute left-2 z-10 grid size-11 place-items-center rounded-full border border-forest-foreground/35 bg-forest-foreground/10 transition-colors hover:bg-forest-foreground/20 disabled:opacity-40 sm:left-5"
                  >
                    <ChevronLeft className="size-6" aria-hidden="true" />
                  </button>

                  <RemoteImage
                    src={images[current]}
                    alt={`${title} — photo ${current + 1}`}
                    priority
                    className="max-h-[calc(100dvh-13rem)] max-w-full rounded-lg object-contain"
                  />

                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next photo"
                    disabled={proxied.length < 2}
                    className="absolute right-2 z-10 grid size-11 place-items-center rounded-full border border-forest-foreground/35 bg-forest-foreground/10 transition-colors hover:bg-forest-foreground/20 disabled:opacity-40 sm:right-5"
                  >
                    <ChevronRight className="size-6" aria-hidden="true" />
                  </button>
                </div>

                <div className="shrink-0 overflow-x-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
                  <div className="mx-auto flex w-max gap-2">
                    {proxied.map((image, index) => (
                      <button
                        key={`thumb-${image}-${index}`}
                        type="button"
                        onClick={() => setCurrent(index)}
                        aria-label={`View photo ${index + 1}`}
                        aria-current={index === current}
                        className={cn(
                          "relative size-16 shrink-0 overflow-hidden rounded-md border-2 transition-opacity sm:size-20",
                          index === current
                            ? "border-forest-foreground opacity-100"
                            : "border-transparent opacity-60 hover:opacity-100",
                        )}
                      >
                        <RemoteImage
                          src={images[index]}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
