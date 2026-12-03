"use client";

import Link from "next/link";
import { BookmarkX, Heart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSaved } from "@/components/layout/SavedProvider";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RemoteImage } from "@/components/ui/remote-image";

export default function SavedPage() {
  const { items, count, remove, clear } = useSaved();

  const handleRemove = (id: string, title: string) => {
    remove(id);
    toast("Removed from saved properties", { description: title });
  };

  const handleClear = () => {
    clear();
    toast.success("All saved properties cleared");
  };

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Your shortlist
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Saved properties
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            {count > 0
              ? `${count} ${count === 1 ? "property is" : "properties are"} saved in this browser.`
              : "Properties you save appear here, stored only in this browser."}
          </p>
        </div>

        {count > 0 ? (
          <Button variant="outline" onClick={handleClear}>
            <Trash2 className="size-4 text-muted-foreground" aria-hidden="true" />
            Clear all
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No saved properties yet"
          description="Tap the heart on any listing to keep it here for later. Saved homes stay in this browser and follow your currency setting."
          action={
            <Link href="/for-sale" className={buttonStyles({ variant: "primary" })}>
              Browse properties for sale
            </Link>
          }
          className="mt-8"
        />
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <RemoteImage
                  src={item.thumbnailUrl}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute right-3 top-3 z-20">
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id, item.title)}
                    aria-label={`Remove ${item.title} from saved properties`}
                    className="grid size-9 place-items-center rounded-full bg-forest/85 text-forest-foreground transition-colors hover:bg-forest"
                  >
                    <BookmarkX className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <span className="tnum text-lg font-bold text-foreground">{item.priceDisplay || "Price not available"}</span>
                <p className="text-[13px] font-semibold text-primary">
                  {item.category === "for-sale"
                    ? "For sale"
                    : item.category === "for-rent"
                      ? "For rent"
                      : "Short let"}
                </p>
                <h2 className="line-clamp-2 font-display text-sm font-semibold leading-snug text-foreground">
                  {item.title}
                </h2>
                {item.locationText ? (
                  <p className="truncate text-[13px] text-muted-foreground">{item.locationText}</p>
                ) : null}
              </div>

              <Link href={item.href} className="absolute inset-0 z-10" aria-label={item.title} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
