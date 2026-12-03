import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { RequestForm } from "@/components/directory/RequestForm";
import { BreadcrumbBar } from "@/components/directory/BreadcrumbBar";
import { buildRequestFormOptions } from "@/components/directory/request-options";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Post a Property Request",
  description:
    "Share the area, budget and property type you want, then let estate agents and property developers on ChrisHomes send back homes that match your brief.",
  path: "/requests/create",
  noindex: true,
});

export default function CreateRequestPage() {
  const options = buildRequestFormOptions();

  return (
    <div className="bg-background">
      <BreadcrumbBar
        items={[
          { label: "Home", href: "/" },
          { label: "Property requests", href: "/requests" },
          { label: "Post a request" },
        ]}
        backHref="/requests"
        backLabel="Back to requests"
      />

      <section className="border-b border-border bg-card">
        <div className="container-page py-7 lg:py-9">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            New request
          </p>
          <h1 className="mt-1.5 font-display text-[1.75rem] font-bold leading-[1.15] tracking-[-0.02em] text-foreground lg:text-[2.25rem]">
            Post a property request
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-[1.6] text-muted-foreground lg:text-base">
            Share the area, budget and type of property you want. Estate agents and property
            developers use the brief to send back homes that fit.
          </p>
        </div>
      </section>

      <div className="container-page py-8 lg:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <RequestForm options={options} />

          <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
            <section
              aria-labelledby="request-notes-heading"
              className="rounded-xl border border-border bg-card p-5 shadow-sm"
            >
              <h2
                id="request-notes-heading"
                className="flex items-center gap-2 text-base font-bold text-foreground"
              >
                <Info className="size-4 text-primary" aria-hidden="true" />
                Before you submit
              </h2>
              <ul className="mt-3 space-y-2.5 text-[13px] leading-[1.55] text-muted-foreground">
                <li>Posting a request is free — ChrisHomes never charges buyers or renters.</li>
                <li>
                  Only share details you are comfortable sending to a property company; contact
                  preferences are used by the responding company.
                </li>
                <li>Never include bank details, card numbers or payment links in your notes.</li>
                <li>
                  Request delivery is currently unavailable, so submitting shows a static error
                  notice and nothing is stored.
                </li>
              </ul>
            </section>

            <Link
              href="/requests"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-primary shadow-sm transition-colors hover:border-primary/40 hover:bg-muted"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to property requests
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
