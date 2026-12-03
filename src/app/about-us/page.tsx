import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Compass,
  Database,
  Heart,
  LandPlot,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { buttonStyles } from "@/components/ui/button";
import { aboutUsJsonLd, aboutUsMetadata } from "@/lib/seo/info";

export const metadata: Metadata = aboutUsMetadata;

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Trustworthy",
    copy: "Clear listing details, visible company names, and no invented claims. If we cannot verify something, we say so.",
  },
  {
    icon: RefreshCw,
    title: "Current",
    copy: "Listings and market data are read live from the companies publishing them, with periodic refreshes rather than a frozen catalogue.",
  },
  {
    icon: Sparkles,
    title: "Effortless",
    copy: "Search, filter, save, and compare without an account — and without advertising clutter competing with the property.",
  },
  {
    icon: MapPin,
    title: "Local",
    copy: "Built around Nigerian states, localities, and the way people actually describe neighbourhoods and estates.",
  },
] as const;

const MARKETS = [
  {
    icon: Building2,
    title: "Houses & flats",
    copy: "Family homes, duplexes, apartments, and self-contained flats.",
    href: "/for-sale",
    cta: "Properties for sale",
  },
  {
    icon: Search,
    title: "Rentals",
    copy: "Yearly rentals across cities, estates, and smaller localities.",
    href: "/for-rent",
    cta: "Properties for rent",
  },
  {
    icon: Heart,
    title: "Short lets",
    copy: "Furnished stays for a few nights, a few weeks, or a work trip.",
    href: "/short-let",
    cta: "Short-let homes",
  },
  {
    icon: LandPlot,
    title: "Land & plots",
    copy: "Plots, serviced land, and sites for development.",
    href: "/for-sale/land",
    cta: "Land for sale",
  },
] as const;

const ARE = [
  "A property marketplace for Nigeria",
  "A search and discovery layer for live listings",
  "Free to browse, search, and save",
  "Clear that listings belong to the companies that publish them",
] as const;

const ARE_NOT = [
  "An estate agent, landlord, or developer",
  "A party to any sale, lease, or payment",
  "A payment or escrow platform in this build",
  "An advertising network or data broker",
] as const;

export default function AboutPage() {
  return (
    <div className="bg-background">
      <JsonLd data={aboutUsJsonLd} />
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-16">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            About ChrisHomes
          </p>
          <h1 className="mt-2 max-w-4xl font-display text-[2.25rem] font-bold leading-[1.05] tracking-[-0.03em] text-foreground sm:text-[3rem] lg:text-[3.75rem]">
            Helping more people find a home across Nigeria.
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-[1.75] text-muted-foreground lg:text-base">
            ChrisHomes brings houses, flats, land, and commercial property together in one calm,
            ad-free marketplace — with live listings, estate agents, property developers, market
            trends, and neighbourhood guides.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/for-sale" className={buttonStyles({ size: "lg" })}>
              Browse properties
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/area-guides" className={buttonStyles({ variant: "outline", size: "lg" })}>
              <Compass className="size-4 text-muted-foreground" aria-hidden="true" />
              Explore area guides
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page py-10 lg:py-14">
        <div className="max-w-3xl">
          <h2 className="font-display text-2xl font-bold leading-tight text-foreground lg:text-[2rem]">
            Property search should be clear, trustworthy, and effortless.
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-[1.75] text-muted-foreground lg:text-[15px]">
            <p>
              Looking for a home in Nigeria often means juggling screenshots, group chats, and
              listings that disappear without explanation. ChrisHomes exists to make that search
              calmer: one place to see what is genuinely available, who is listing it, and what the
              area is like.
            </p>
            <p>
              We are a small, focused product. We do not run ads, we do not sell attention, and we
              do not pretend to be the company selling the property. Our job is to help you find the
              right place and reach the right people.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((value) => {
            const Icon = value.icon;
            return (
              <div key={value.title} className="rounded-xl border border-border bg-card p-5 shadow-sm">
                <span className="grid size-10 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-display text-base font-bold text-foreground">
                  {value.title}
                </h3>
                <p className="mt-1.5 text-sm leading-[1.65] text-muted-foreground">{value.copy}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-muted/40">
        <div className="container-page py-10 lg:py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold leading-tight text-foreground lg:text-[2rem]">
              One platform, every way to move.
            </h2>
            <p className="mt-2 text-sm leading-[1.7] text-muted-foreground">
              The same search experience covers buying, renting, short stays, and land — without
              sending you to a different site for each one.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MARKETS.map((market) => {
              const Icon = market.icon;
              return (
                <Link
                  key={market.title}
                  href={market.href}
                  className="group rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40"
                >
                  <span className="grid size-10 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-foreground">
                    {market.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-[1.65] text-muted-foreground">
                    {market.copy}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                    {market.cta}
                    <ArrowRight
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-page py-10 lg:py-14">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-foreground lg:text-[2rem]">
              Built around live listing data.
            </h2>
            <div className="mt-4 space-y-3 text-sm leading-[1.75] text-muted-foreground">
              <p>
                Every property page is generated from the listing published by the company that
                owns it. Prices, photos, specifications, and agent details stay with the listing
                rather than being copied into a stale catalogue.
              </p>
              <p>
                Market trends use live listing data, and area guides pair neighbourhood notes with
                the properties currently listed in that area. That keeps the advice close to what is
                actually available, and makes it easier to see when a market is thin.
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            {[
              {
                icon: Database,
                title: "Live data, refreshed",
                copy: "Listing pages and market tables read from the upstream feed with periodic revalidation.",
              },
              {
                icon: Users,
                title: "Read-only company details",
                copy: "Agent and developer information is shown as metadata; ChrisHomes does not impersonate the company.",
              },
              {
                icon: BadgeCheck,
                title: "No ads, no trackers",
                copy: "No ad slots, no analytics scripts, and no third-party pixels compete with the property you are viewing.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                    <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{item.copy}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <h2 className="font-display text-2xl font-bold leading-tight text-foreground lg:text-[2rem]">
            Some things we are, and some things we aren’t.
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-primary/25 bg-primary-soft/40 p-5">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                We are
              </h3>
              <ul className="mt-3 space-y-2.5">
                {ARE.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm leading-6 text-foreground">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-background p-5">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Store className="size-4 text-muted-foreground" aria-hidden="true" />
                We aren’t
              </h3>
              <ul className="mt-3 space-y-2.5">
                {ARE_NOT.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-12 text-center lg:py-16">
        <h2 className="font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em] text-foreground sm:text-[2.25rem]">
          Find your home.
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-[1.7] text-muted-foreground">
          Start with a live search, or read the area guide for the neighbourhood you have in mind.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/for-sale" className={buttonStyles({ size: "lg" })}>
            Browse for sale
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/for-rent" className={buttonStyles({ variant: "outline", size: "lg" })}>
            Browse for rent
          </Link>
          <Link href="/contact-us" className={buttonStyles({ variant: "ghost", size: "lg" })}>
            Contact us
          </Link>
        </div>
      </section>
    </div>
  );
}
