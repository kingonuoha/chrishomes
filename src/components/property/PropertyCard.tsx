import Link from "next/link";
import { CalendarDays, Images, MapPin } from "lucide-react";
import type { PropertySummary } from "@/types/property";
import { mediaProxyPath } from "@/lib/npc/media";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";
import { AgentInline } from "./AgentInline";
import { CallAgentButton } from "./CallAgentButton";
import { PriceDisplay } from "./PriceDisplay";
import { PropertyBadges } from "./PropertyBadges";
import { SaveButton } from "./SaveButton";
import { SpecRow } from "./SpecRow";
import { listingCategoryLabel } from "./property-label";

export interface PropertyCardProps {
  property: PropertySummary;
  variant?: "vertical" | "horizontal";
  priority?: boolean;
  className?: string;
}

/**
 * Reference card anatomy: photo with save + photo-count, price, category label,
 * title, description, location + added chip, specs, read-only agent row.
 */
export function PropertyCard({ property, variant = "vertical", priority, className }: PropertyCardProps) {
  const label = listingCategoryLabel(property);
  /* Upstream URLs are converted before they cross into a client component. */
  const imageSrc = mediaProxyPath(property.thumbnailUrl);
  const saveTarget: PropertySummary =
    imageSrc === property.thumbnailUrl ? property : { ...property, thumbnailUrl: imageSrc };

  if (variant === "horizontal") {
    return (
      <article
        className={cn(
          "group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md md:flex-row",
          className,
        )}
      >
        <div className="relative w-full md:w-[320px] md:shrink-0">
          <div className="relative aspect-[4/3] w-full md:absolute md:inset-0 md:aspect-auto">
            <RemoteImage
              src={imageSrc}
              alt=""
              priority={priority}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="absolute left-3 top-3 flex max-w-[calc(100%-4rem)] flex-wrap gap-1.5">
            <PropertyBadges badges={property.badges} />
          </div>

          <div className="absolute right-3 top-3 z-20">
            <SaveButton property={saveTarget} />
          </div>

          {property.photoCount ? (
            <span className="absolute bottom-3 left-3 inline-flex h-7 items-center gap-1 rounded-full bg-forest/85 px-2.5 text-xs font-semibold text-forest-foreground">
              <Images className="size-3" aria-hidden="true" />
              {property.photoCount}
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col p-4 md:p-6">
          <PriceDisplay
            priceNgn={property.priceNgn}
            fallbackDisplay={property.priceDisplay}
            pricePeriod={property.pricePeriod}
            className="text-[1.375rem]"
          />

          <p className="mt-2 text-sm font-semibold text-primary">{label}</p>

          <h3 className="mt-1.5 line-clamp-2 font-display text-xl font-semibold text-foreground">
            {property.title}
          </h3>

          {property.shortDescription ? (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.55] text-muted-foreground">
              {property.shortDescription}
            </p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
            {property.locationText ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{property.locationText}</span>
              </span>
            ) : null}
            {property.addedDate ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-foreground">
                <CalendarDays className="size-3 text-muted-foreground" aria-hidden="true" />
                {property.addedDate}
              </span>
            ) : null}
          </div>

          <SpecRow
            bedrooms={property.bedrooms}
            bathrooms={property.bathrooms}
            toilets={property.toilets}
            parkingSpaces={property.parkingSpaces}
            className="mt-2 pt-1"
          />

          {property.agentName ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <AgentInline name={property.agentName} verified={property.badges.some(isVerifiedBadge)} />
              <div className="relative z-20 flex items-center gap-2.5">
                <CallAgentButton />
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <span className="text-sm font-medium text-muted-foreground">Listing agent</span>
              <div className="relative z-20 flex items-center gap-2.5">
                <CallAgentButton />
              </div>
            </div>
          )}
        </div>

        <Link
          href={property.href}
          className="absolute inset-0 z-10"
          aria-label={property.title}
        />
      </article>
    );
  }

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md",
        className,
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <RemoteImage
          src={imageSrc}
          alt=""
          priority={priority}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute left-3 top-3 flex max-w-[calc(100%-4rem)] flex-wrap gap-1.5">
          <PropertyBadges badges={property.badges} />
        </div>
        <div className="absolute right-3 top-3 z-20">
          <SaveButton property={saveTarget} />
        </div>
        {property.photoCount ? (
          <span className="absolute bottom-3 left-3 inline-flex h-7 items-center gap-1 rounded-full bg-forest/85 px-2.5 text-xs font-semibold text-forest-foreground">
            <Images className="size-3" aria-hidden="true" />
            {property.photoCount}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <PriceDisplay
          priceNgn={property.priceNgn}
          fallbackDisplay={property.priceDisplay}
          pricePeriod={property.pricePeriod}
          className="text-xl"
        />
        <p className="text-sm font-semibold text-primary">{label}</p>
        <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug text-foreground">
          {property.title}
        </h3>

        {property.locationText ? (
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{property.locationText}</span>
          </p>
        ) : null}

        <SpecRow
          bedrooms={property.bedrooms}
          bathrooms={property.bathrooms}
          toilets={property.toilets}
          className="mt-1"
        />
      </div>

      <Link href={property.href} className="absolute inset-0 z-10" aria-label={property.title} />
    </article>
  );
}

function isVerifiedBadge(badge: string): boolean {
  return /verified/i.test(badge);
}
