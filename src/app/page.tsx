import { siteConfig } from "@/config/site";
import { formatMoney } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentDemo } from "@/components/foundation/payment-demo";

const TOKEN_SWATCHES: readonly {
  name: string;
  token: string;
  className: string;
  usage: string;
}[] = [
  {
    name: "Primary",
    token: "--primary",
    className: "bg-primary",
    usage: "Primary CTAs, links, focus rings",
  },
  {
    name: "Primary hover",
    token: "--primary-hover",
    className: "bg-primary-hover",
    usage: "Hover states on primary actions",
  },
  {
    name: "Deep forest",
    token: "--forest",
    className: "bg-forest",
    usage: "Hero bands, footer anchor",
  },
  {
    name: "Accent",
    token: "--accent",
    className: "bg-accent",
    usage: "Verified badges, positive trends",
  },
  {
    name: "Featured gold",
    token: "--featured",
    className: "bg-featured",
    usage: "Premium listing pills only",
  },
  {
    name: "Primary soft",
    token: "--primary-soft",
    className: "bg-primary-soft",
    usage: "Active nav, tinted chips",
  },
  {
    name: "Muted",
    token: "--muted",
    className: "bg-muted",
    usage: "Filters, skeletons, zebra rows",
  },
  {
    name: "Border",
    token: "--border",
    className: "bg-border",
    usage: "Card dividers, input outlines",
  },
];

function SkeletonPropertyCard() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <CardContent className="space-y-3 pt-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-7 w-16" />
        </div>
      </CardContent>
      <div className="border-t border-border p-4">
        <Skeleton className="h-8 w-32" />
      </div>
    </Card>
  );
}

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden bg-forest text-forest-foreground">
        <div
          className="pointer-events-none absolute -right-24 -top-32 size-96 rounded-full bg-primary/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-40 left-1/3 size-80 rounded-full bg-accent/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="container-page relative py-16 sm:py-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-forest-foreground/25 bg-forest-foreground/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-forest-foreground/85">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
            Phase 0 · Foundation
          </span>

          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
            ChrisHomes
          </h1>
          <p className="mt-4 max-w-2xl font-display text-xl font-semibold text-forest-foreground/90 sm:text-2xl">
            {siteConfig.tagline}
          </p>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-forest-foreground/65 sm:text-base">
            Phase 0 foundation: green design system, app shell, static payment safety.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#design-system"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-forest-foreground px-6 text-sm font-semibold text-forest transition-colors hover:bg-forest-foreground/90"
            >
              Explore the foundation
            </a>
            <a
              href="#payments"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-forest-foreground/30 px-6 text-sm font-semibold text-forest-foreground transition-colors hover:bg-forest-foreground/10"
            >
              Static payment safety
            </a>
          </div>
        </div>
      </section>

      <section id="design-system" className="container-page scroll-mt-24 py-14">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Design system
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Emerald and forest green, in light and dark
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Every surface, card, and control reads from semantic tokens. Switch the theme from the
            header to verify both modes — no hardcoded surfaces.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOKEN_SWATCHES.map((swatch) => (
            <div key={swatch.token} className="rounded-xl border border-border bg-card p-3">
              <div className={cn("h-20 rounded-lg border border-border/60", swatch.className)} />
              <p className="mt-3 text-sm font-semibold text-foreground">{swatch.name}</p>
              <p className="font-mono text-xs text-muted-foreground">{swatch.token}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{swatch.usage}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page pb-14">
        <Card>
          <CardHeader>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Typography
            </p>
            <CardTitle className="text-2xl sm:text-3xl">
              Find your next home across Nigeria
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              Plus Jakarta Sans carries display headings with Inter for body copy, labels, and
              prices. All figures use tabular numerals so listing prices align cleanly in cards and
              tables.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="tnum font-display text-2xl font-bold text-foreground">
                {formatMoney(300_000_000, "NGN")}
              </span>
              <Badge variant="primary">New listing</Badge>
              <Badge variant="verified">Verified agent</Badge>
              <Badge variant="featured">Premium</Badge>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="container-page pb-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Loading states
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
              Property card skeletons
            </h2>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Shimmer placeholders keep layout stable while live listings load.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonPropertyCard />
          <SkeletonPropertyCard />
          <SkeletonPropertyCard />
        </div>
      </section>

      <section id="payments" className="container-page scroll-mt-24 pb-16">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Payments
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Static payment safety
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            ChrisHomes has no online payments. Every pay, boost, or upgrade trigger shows the same
            deterministic notice below — in dialog or inline banner form.
          </p>
        </div>

        <div className="mt-6">
          <PaymentDemo />
        </div>
      </section>
    </div>
  );
}
