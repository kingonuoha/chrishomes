import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info, Search } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { HowItWorksSteps } from "@/components/directory/HowItWorksSteps";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Property Requests",
  description:
    "Post a free property request on ChrisHomes and tell estate agents and property developers the area, budget and type of home you are looking for.",
  path: "/requests",
});

export default function RequestsPage() {
  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Property requests
            </p>
            <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-foreground lg:text-[2.75rem]">
              Property Requests
            </h1>
            <p className="mt-3 text-sm leading-[1.65] text-muted-foreground lg:text-base">
              Tell estate agents and property developers exactly what you are looking for — the
              area, the budget and the kind of home — and let the right companies come to you with
              matching listings.
            </p>
            <p className="mt-2 text-sm leading-[1.65] text-muted-foreground lg:text-base">
              Posting a request is free for buyers and renters. ChrisHomes does not charge seekers to
              send a brief to the companies listed on the directory.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/requests/create" className={buttonStyles({ size: "lg" })}>
              Post a request
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/agents" className={buttonStyles({ variant: "outline", size: "lg" })}>
              <Search className="size-4 text-muted-foreground" aria-hidden="true" />
              Browse estate agents
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page py-10 lg:py-14">
        <div className="max-w-2xl">
          <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">How it works</h2>
          <p className="mt-1.5 text-sm leading-[1.65] text-muted-foreground">
            Three steps from a rough idea to a shortlist of homes that match your brief.
          </p>
        </div>

        <HowItWorksSteps className="mt-5" />

        <div className="mt-8 flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-start">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
            <Info className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-foreground">
              Request delivery is temporarily unavailable
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              You can open the request form and see exactly how it works, but submitting it shows a
              static error notice:{" "}
              <span className="font-semibold text-foreground">
                “An error occurred. Please try again later.”
              </span>{" "}
              Nothing is sent to companies and nothing is stored.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-base font-bold text-foreground">Looking for a home?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Browse live listings while companies review your brief.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/for-sale" className={buttonStyles({ variant: "outline", size: "sm" })}>
                For sale
              </Link>
              <Link href="/for-rent" className={buttonStyles({ variant: "outline", size: "sm" })}>
                For rent
              </Link>
              <Link href="/short-let" className={buttonStyles({ variant: "outline", size: "sm" })}>
                Short let
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-base font-bold text-foreground">Are you a property company?</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Compare the estate agents and property developers listing on ChrisHomes.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/agents" className={buttonStyles({ variant: "outline", size: "sm" })}>
                Estate agents
              </Link>
              <Link href="/developers" className={buttonStyles({ variant: "outline", size: "sm" })}>
                Property developers
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
