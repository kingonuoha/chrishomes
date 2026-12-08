import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  Building2,
  ChartColumn,
  Coins,
  Heart,
  Leaf,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { HomepageData } from "@/types/property";
import { getHomepageData } from "@/lib/npc/parsers/homepage";
import { buttonStyles } from "@/components/ui/button";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { ContactConciergeCard } from "@/components/layout/ContactConciergeCard";
import { AgentTeaserCard } from "@/components/home/AgentTeaserCard";
import { hasAnyContactValue } from "@/config/site";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { PopularSearches } from "@/components/home/PopularSearches";
import { MarketReportStrip, PopularStates } from "@/components/home/PopularStates";
import { PropertyCard } from "@/components/property/PropertyCard";
import { HeroSearchPanel } from "@/components/search/HeroSearchPanel";
import { buildMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

/**
 * The root segment does NOT receive the layout title template (verified in the
 * rendered HTML: `%s | ChrisHomes` only applies to child segments), so the
 * homepage title carries the brand itself — no double-branding anywhere.
 * `Organization` + `WebSite` schema is emitted once sitewide by the root layout;
 * this page intentionally adds no JSON-LD of its own.
 */
export const metadata: Metadata = buildMetadata({
  title: "ChrisHomes — Find Your Next Home Across Nigeria",
  description:
    "Browse live houses, flats, land and commercial property for sale, for rent and short let across Lagos, Abuja and every major city in Nigeria.",
  path: "/",
});

const WHY_COLUMNS = [
  {
    icon: ShieldCheck,
    title: "Reviewed listings",
    copy: "Listings are reviewed by our team, and you can report anything that looks wrong.",
  },
  {
    icon: Users,
    title: "Agents & developers",
    copy: "Connect directly with agencies and developers listing across the country.",
  },
  {
    icon: SlidersHorizontal,
    title: "Powerful search",
    copy: "Filter by location, budget, property type and amenities to find the right place fast.",
  },
  {
    icon: Coins,
    title: "Free for seekers",
    copy: "Browsing, saving and enquiring on any property is completely free — no fees, ever.",
  },
] as const;

const DEVICE_FEATURES = [
  {
    icon: BellRing,
    title: "Save your searches",
    copy: "Keep the filters that matter and come back to them on any device.",
  },
  {
    icon: Heart,
    title: "Save & compare",
    copy: "Shortlist homes, compare prices and revisit them from your saved list.",
  },
  {
    icon: Phone,
    title: "Contact agents",
    copy: "Reach the listing agent or developer directly from any property page.",
  },
] as const;

const AGENT_BENEFITS = [
  { icon: Users, title: "Reach serious buyers", copy: "Put listings in front of active property seekers nationwide." },
  { icon: BadgeCheck, title: "Verified agent badge", copy: "Build trust with a verified agency or developer profile." },
  { icon: ChartColumn, title: "Listing performance", copy: "See how your homes are discovered across the marketplace." },
  { icon: Leaf, title: "No ad clutter", copy: "Your listing stays on a clean, fast, green-branded marketplace." },
] as const;

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">{eyebrow}</p>
        <h2 className="mt-1 font-display text-2xl font-bold text-foreground lg:text-3xl">{title}</h2>
        {description ? (
          <p className="mt-2 max-w-xl text-sm text-muted-foreground lg:text-[15px]">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export default async function HomePage() {
  const homepage = await getHomepageData();
  const data: HomepageData | null = homepage.ok ? homepage.data : null;
  const listings = data
    ? data.featuredListings.length > 0
      ? data.featuredListings
      : data.latestListings
    : [];
  /* Featured and latest lists are disjoint in the catalog; keep the fallback duplicate-free. */
  const featuredIds = new Set(listings.map((property) => property.id));
  const latest = data
    ? data.latestListings.filter((property) => !featuredIds.has(property.id))
    : [];
  const agents = data?.featuredAgents ?? [];

  return (
    <div>
      <section className="relative overflow-hidden bg-forest text-forest-foreground">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(60% 60% at 78% 0%, rgba(16,185,129,0.35), transparent 70%), radial-gradient(65% 65% at 6% 100%, rgba(4,120,87,0.55), transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "linear-gradient(rgba(236,253,245,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(236,253,245,0.6) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />

        <div className="container-page relative flex flex-col items-center gap-6 py-12 text-center lg:gap-7 lg:py-[76px]">
          <span className="inline-flex items-center gap-2 rounded-full border border-forest-foreground/20 bg-forest-foreground/10 px-3 py-1 text-xs font-semibold text-forest-foreground/90">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Nigeria property marketplace
          </span>

          <h1 className="max-w-3xl font-display text-[2.25rem] font-extrabold leading-[1.08] tracking-tight text-forest-foreground sm:text-5xl lg:text-[3.5rem]">
            Find your next home across Nigeria
          </h1>
          <p className="max-w-xl text-sm text-forest-muted sm:text-[17px]">
            Search thousands of houses, flats, land and commercial property for sale and rent —
            across every major city in Nigeria.
          </p>

          <div className="w-full max-w-[1080px] text-left">
            <HeroSearchPanel />
          </div>

          {data && data.stats && data.stats.length > 0 ? (
            <div className="mt-2 flex w-full max-w-[1080px] flex-wrap items-center justify-center gap-y-4 divide-forest-foreground/15 sm:divide-x">
              {data.stats.slice(0, 4).map((stat) => (
                <div key={stat.label} className="flex flex-col px-3 text-center sm:px-6">
                  <span className="tnum text-xl font-bold text-forest-foreground sm:text-2xl">
                    {stat.value}
                  </span>
                  <span className="mt-0.5 text-xs text-forest-muted sm:text-sm">{stat.label}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="border-b border-border bg-card">
        <div className="container-page py-5">
          <PopularSearches />
        </div>
      </section>

      {homepage.ok === false ? (
        <section className="container-page py-12">
          <UpstreamErrorState failure={homepage} title="We couldn’t load live listings" />
        </section>
      ) : null}

      {data ? (
        <>
          {data.categoryCounts.length > 0 ? (
            <section className="bg-background">
              <div className="container-page py-12 lg:py-20">
                <SectionHeading
                  eyebrow="Browse by type"
                  title="What kind of property are you after?"
                  description="Jump straight into the category that fits your search."
                />
                <div className="mt-8">
                  <CategoryGrid categories={data.categoryCounts} />
                </div>
              </div>
            </section>
          ) : null}

          {listings.length > 0 ? (
            <section className="bg-card">
              <div className="container-page py-12 lg:py-20">
                <SectionHeading
                  eyebrow="Featured listings"
                  title="Featured properties"
                  description="Listings from featured agents and developers, refreshed as new ones come in."
                  action={
                    <div className="hidden sm:block">
                      <Link href="/for-sale" className={buttonStyles({ variant: "outline" })}>
                        View all listings
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </div>
                  }
                />
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {listings.slice(0, 9).map((property, index) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      priority={index === 0}
                    />
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {latest.length > 0 ? (
            <section className="border-y border-border bg-muted">
              <div className="container-page py-12 lg:py-20">
                <SectionHeading
                  eyebrow="Latest listings"
                  title="Just added to ChrisHomes"
                  description="The newest houses, flats, land and commercial spaces published by agents and developers."
                  action={
                    <div className="hidden sm:block">
                      <Link href="/for-sale" className={buttonStyles({ variant: "outline" })}>
                        Browse all properties
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </div>
                  }
                />
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {latest.slice(0, 9).map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {data.popularStates.length > 0 ? (
            <section className="bg-background">
              <div className="container-page py-12 lg:py-20">
                <SectionHeading
                  eyebrow="Popular locations"
                  title="Explore property by city"
                  description="Find where your next home could be, from buzzing cities to quiet neighbourhoods."
                />
                <div className="mt-6">
                  <PopularStates states={data.popularStates} />
                </div>
                <div className="mt-5">
                  <MarketReportStrip />
                </div>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      <section className="relative overflow-hidden bg-forest text-forest-foreground">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #ecfdf5 0, transparent 45%), radial-gradient(circle at 80% 80%, #10b981 0, transparent 45%)",
          }}
        />
        <div className="container-page relative py-14 text-center lg:py-[88px]">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-forest-muted">
            Why ChrisHomes
          </p>
          <h2 className="mx-auto mt-1 max-w-xl font-display text-2xl font-bold text-forest-foreground lg:text-[2rem]">
            A smarter, safer way to find property
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-forest-muted lg:text-base">
            ChrisHomes takes the guesswork and risk out of house-hunting in Nigeria.
          </p>

          <div className="mt-10 grid gap-6 text-left sm:grid-cols-2 lg:grid-cols-4">
            {WHY_COLUMNS.map((column) => {
              const Icon = column.icon;
              return (
                <div key={column.title} className="rounded-lg">
                  <span className="inline-flex size-[52px] items-center justify-center rounded-full bg-forest-foreground/10 text-forest-foreground">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-forest-foreground">
                    {column.title}
                  </h3>
                  <p className="mt-1 text-[13px] leading-6 text-forest-muted">{column.copy}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {agents.length > 0 ? (
        <section className="bg-card">
          <div className="container-page py-12 lg:py-20">
            <SectionHeading
              eyebrow="Agents & developers"
              title="Featured agents & developers"
              description="Connect directly with agencies and developers on ChrisHomes."
              action={
                <div className="hidden flex-wrap gap-3 sm:flex">
                  <Link href="/agents" className={buttonStyles({ variant: "outline" })}>
                    Browse all agents
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link href="/developers" className={buttonStyles({ variant: "outline" })}>
                    Browse all developers
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              }
            />
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {agents.map((agent) => (
                <AgentTeaserCard key={`${agent.role}:${agent.slug}`} agent={agent} />
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-3 sm:hidden">
              <Link href="/agents" className={buttonStyles({ variant: "outline" })}>
                Browse all agents
              </Link>
              <Link href="/developers" className={buttonStyles({ variant: "outline" })}>
                Browse all developers
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className="border-y border-forest-foreground/10 bg-forest text-forest-foreground">
        <div className="container-page flex flex-col gap-10 py-14 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:py-[68px]">
          <div className="max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-forest-muted">
              ChrisHomes on every screen
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-forest-foreground lg:text-4xl">
              Search, compare and save on any device
            </h2>
            <p className="mt-3 text-[15px] text-forest-muted">
              No app install required. Browse live listings, shortlist homes and contact agents from
              your phone, tablet or desktop — the same saved list follows you.
            </p>
            <Link
              href="/for-sale"
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-forest-foreground px-5 text-sm font-semibold text-forest transition-colors hover:bg-forest-foreground/90"
            >
              Browse properties
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="space-y-4 lg:w-80">
            {DEVICE_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex items-start gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-forest-foreground/10 text-forest-foreground">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-forest-foreground">
                      {feature.title}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-forest-muted">{feature.copy}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-12 lg:py-20">
          <div className="flex flex-col gap-10 rounded-xl border border-border bg-card p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-14">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                List with ChrisHomes
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-foreground lg:text-3xl">
                Are you an estate agent or developer?
              </h2>
              <p className="mt-2 text-sm text-foreground lg:text-[15px]">
                List your properties on ChrisHomes and put them in front of thousands of serious
                buyers and renters every day.
              </p>
              <Link
                href="/post-property"
                className={buttonStyles({ size: "lg", className: "mt-5" })}
              >
                Post a property
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:w-[430px]">
              {AGENT_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div key={benefit.title} className="flex items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-foreground">
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">
                        {benefit.title}
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">
                        {benefit.copy}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {hasAnyContactValue() ? (
            <ContactConciergeCard className="mx-auto mt-8 max-w-3xl" />
          ) : null}

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Building2 className="size-4" aria-hidden="true" />
            Live listings across every major city in Nigeria.
          </div>
        </div>
      </section>
    </div>
  );
}
