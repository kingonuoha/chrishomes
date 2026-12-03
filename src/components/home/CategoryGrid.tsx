import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  House,
  LandPlot,
  Store,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { HomepageData } from "@/types/property";

const ICONS: Readonly<Record<string, LucideIcon>> = {
  house: House,
  flats: Building2,
  land: LandPlot,
  complex: Store,
  calendar: CalendarDays,
  "office-space": Briefcase,
  warehouse: Warehouse,
};

export interface CategoryGridProps {
  categories: HomepageData["categoryCounts"];
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  if (categories.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {categories.map((category) => {
        const Icon = ICONS[category.iconKey] ?? Building2;
        return (
          <Link
            key={category.href}
            href={category.href}
            className="group flex flex-col gap-4 rounded-lg border border-border bg-card p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className="inline-flex size-12 items-center justify-center rounded-md bg-primary-soft text-primary-soft-foreground">
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-bold text-foreground">{category.label}</span>
              <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-primary">
                View {category.countLabel}
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
