import Link from "next/link";
import type { Metadata } from "next";
import { Info, ShieldCheck } from "lucide-react";
import { FaqAccordion } from "@/components/info/FaqAccordion";
import { PlanCard, type PricingPlan } from "@/components/info/PlanCard";
import { pricingMetadata } from "@/lib/seo/info";

export const metadata: Metadata = pricingMetadata;

const PLANS: readonly PricingPlan[] = [
  {
    name: "Free",
    priceLabel: "Free",
    tagline: "For anyone searching for a home, land, or a place to rent.",
    features: [
      "Browse every live listing",
      "Save properties on this device",
      "Area guides and market trends",
      "No account or card required",
    ],
  },
  {
    name: "Basic",
    priceLabel: "Contact sales",
    tagline: "For individual landlords and small agencies testing the market.",
    features: [
      "Everything in Free",
      "A company profile page",
      "Up to 10 active listings",
      "Standard search placement",
    ],
  },
  {
    name: "Premium",
    priceLabel: "Contact sales",
    tagline: "For established agencies listing across multiple localities.",
    features: [
      "Everything in Basic",
      "Up to 50 active listings",
      "Featured placement eligibility",
      "Listing performance insights",
    ],
    highlighted: true,
  },
  {
    name: "Premium Plus",
    priceLabel: "Contact sales",
    tagline: "For developers and high-volume agencies with a national presence.",
    features: [
      "Everything in Premium",
      "Unlimited active listings",
      "Top promoted placement",
      "Priority support",
    ],
  },
] as const;

const PRICING_FAQS = [
  {
    question: "Can I pay for a plan today?",
    answer:
      "No. Online checkout, boosts, and upgrades are unavailable in this build. Choose plan opens a static payment notice and no charge is made.",
  },
  {
    question: "Why are prices shown as Contact sales?",
    answer:
      "Plan prices are not published yet. Rather than invent a figure, the paid plans show Contact sales and describe the intended package outline only.",
  },
  {
    question: "Do people searching for a home pay anything?",
    answer:
      "No. Browsing, searching, saving, area guides, and market trends are free for people looking for a property.",
  },
] as const;

export default function PricingPage() {
  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Pricing</p>
          <h1 className="mt-2 max-w-3xl font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            Plans for companies that list property.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
            Searching for a home is always free. The packages below are an outline of how agencies
            and developers will be able to increase their reach — online checkout is not available
            in this build.
          </p>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-start">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
            <Info className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-foreground">Plan checkout is unavailable</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Every Choose plan button opens the same static message: an error occurred and online
              payments are currently unavailable. Package inclusions are indicative and are not
              active in this build.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => (
            <PlanCard key={plan.name} plan={plan} />
          ))}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              What is free, permanently
            </h2>
            <p className="mt-2 text-sm leading-[1.7] text-muted-foreground">
              People searching for a home never need a plan. Browse listings, save a shortlist,
              compare areas, and read market trends without an account or a card. ChrisHomes does
              not put ads in front of that search.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/for-sale"
                className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Browse for sale
              </Link>
              <Link
                href="/for-rent"
                className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Browse for rent
              </Link>
            </div>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-foreground">Billing questions</h2>
            <FaqAccordion items={PRICING_FAQS} defaultOpenIndex={0} className="mt-3" />
          </section>
        </div>
      </div>
    </div>
  );
}
