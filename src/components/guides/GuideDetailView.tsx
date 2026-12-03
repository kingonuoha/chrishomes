import Link from "next/link";
import { ArrowRight, ChevronRight, House, MapPin } from "lucide-react";
import type { AreaGuideDetail, AreaGuideSummary } from "@/types/property";
import { EmptyState } from "@/components/ui/empty-state";
import { RemoteImage } from "@/components/ui/remote-image";
import { PropertyCard } from "@/components/property/PropertyCard";
import { GuideCard } from "./GuideCard";
import { GuideSections } from "./GuideSections";

export interface GuideDetailViewProps {
  guide: AreaGuideDetail;
  relatedGuides: AreaGuideSummary[];
}

export function GuideDetailView({ guide, relatedGuides }: GuideDetailViewProps) {
  return (
    <div className="bg-background">
      <div className="border-b border-border bg-card">
        <div className="container-page py-6 lg:py-9">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-primary">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3" />
              </li>
              <li>
                <Link href="/area-guides" className="hover:text-primary">
                  Area guides
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3" />
              </li>
              <li className="text-foreground">{guide.name}</li>
            </ol>
          </nav>

          {guide.state ? (
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-soft-foreground">
              <MapPin className="size-3" aria-hidden="true" />
              {guide.state}
            </p>
          ) : null}
          <h1 className="mt-2 max-w-4xl font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            {guide.name || "Area guide"}
          </h1>
          {guide.excerpt ? (
            <p className="mt-3 max-w-3xl text-sm leading-[1.75] text-muted-foreground lg:text-base">
              {guide.excerpt}
            </p>
          ) : null}
        </div>
      </div>

      <div className="container-page py-7 lg:py-10">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted lg:aspect-[21/9]">
          <RemoteImage
            src={guide.imageUrl}
            alt={`${guide.name} area guide`}
            priority
            className="h-full w-full object-cover"
            fallback={
              <span className="grid h-full w-full place-items-center bg-muted text-muted-foreground">
                <MapPin className="size-8" aria-hidden="true" />
              </span>
            }
          />
        </div>

        <GuideSections sections={guide.sections} className="mt-8" />

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
                Properties in {guide.name}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Live listings from estate agents and property developers in this area.
              </p>
            </div>
            <Link
              href="/for-sale"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Browse all properties
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {guide.relatedListings.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {guide.relatedListings.map((property, index) => (
                <PropertyCard key={property.id} property={property} priority={index < 3} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={House}
              title={`No live listings in ${guide.name} right now`}
              description="New properties appear as companies publish them. Browse nearby areas or check back shortly."
              action={
                <Link
                  href="/for-sale"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Browse properties for sale
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              }
              className="mt-4"
            />
          )}
        </section>

        {relatedGuides.length > 0 ? (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              More guides in {guide.state}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedGuides.map((related) => (
                <GuideCard key={`${related.slug}-${related.name}`} guide={related} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
