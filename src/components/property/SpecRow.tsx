import { Bath, BedDouble, Car, House, Toilet } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SpecRowProps {
  bedrooms?: number | null;
  bathrooms?: number | null;
  toilets?: number | null;
  parkingSpaces?: number | null;
  propertyType?: string;
  variant?: "inline" | "tiles";
  className?: string;
}

interface InlineSpec {
  icon: typeof BedDouble;
  value: number;
  label: string;
}

function specItems({
  bedrooms,
  bathrooms,
  toilets,
  parkingSpaces,
}: Pick<SpecRowProps, "bedrooms" | "bathrooms" | "toilets" | "parkingSpaces">): InlineSpec[] {
  return [
    bedrooms ? { icon: BedDouble, value: bedrooms, label: bedrooms === 1 ? "bed" : "beds" } : null,
    bathrooms ? { icon: Bath, value: bathrooms, label: "baths" } : null,
    toilets ? { icon: Toilet, value: toilets, label: "toilets" } : null,
    parkingSpaces ? { icon: Car, value: parkingSpaces, label: "parking" } : null,
  ].filter((item): item is InlineSpec => item !== null);
}

const TILE_CAPTIONS: Readonly<Record<string, string>> = {
  bed: "Bedrooms",
  beds: "Bedrooms",
  baths: "Bathrooms",
  toilets: "Toilets",
  parking: "Parking",
};

export function SpecRow(props: SpecRowProps) {
  const { variant = "inline", propertyType, className } = props;
  const items = specItems(props);

  if (variant === "tiles") {
    const tiles: Array<{ icon: typeof BedDouble; value: string | number; caption: string }> = [
      ...items.map((item) => ({
        icon: item.icon,
        value: item.value,
        caption: TILE_CAPTIONS[item.label] ?? "Details",
      })),
      ...(propertyType
        ? [{ icon: House, value: propertyType, caption: "Property type" }]
        : []),
    ];

    if (tiles.length === 0) return null;

    return (
      <div className={cn("grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4", className)}>
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.caption}
              className="flex items-center gap-3 rounded-lg bg-muted/70 p-3 lg:p-3.5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-primary-soft-foreground">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-bold text-foreground">{tile.value}</span>
                <span className="text-xs font-medium text-muted-foreground">{tile.caption}</span>
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-foreground",
        className,
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <span key={item.label + item.value} className="inline-flex items-center gap-1.5">
            <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="tnum">{item.value}</span>
            <span className="text-muted-foreground">{item.label}</span>
          </span>
        );
      })}
    </div>
  );
}
