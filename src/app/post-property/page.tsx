import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, Info, ShieldCheck } from "lucide-react";
import { buildRequestFormOptions } from "@/components/directory/request-options";
import { PostPropertyForm } from "@/components/info/PostPropertyForm";
import { postPropertyMetadata } from "@/lib/seo/info";

export const metadata: Metadata = postPropertyMetadata;

const CHECKLIST = [
  "Accurate asking price and rent period",
  "Bedrooms, bathrooms, and property type",
  "State, locality, and nearest landmark",
  "A clear description of the property and estate",
  "Photos the company has the right to publish",
] as const;

export default function PostPropertyPage() {
  const options = buildRequestFormOptions();

  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Advertise with ChrisHomes
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            Post a property.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
            See the information a complete ChrisHomes listing needs. Publishing is not available in
            this build — the Publish property button shows a static notice and nothing is uploaded
            or stored.
          </p>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <PostPropertyForm options={options} />

          <aside className="space-y-4 lg:sticky lg:top-20">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                Before you publish
              </h2>
              <ul className="mt-3 space-y-2.5">
                {CHECKLIST.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[13px] leading-5 text-muted-foreground">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <Info className="size-4 text-primary" aria-hidden="true" />
                Publishing is offline
              </h2>
              <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
                Listing submission, photo upload, boosts, and payment are not active in this build.
                The form validates your details, then shows the static error notice.
              </p>
              <Link
                href="/pricing"
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
              >
                Compare company plans
              </Link>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                Listing standards
              </h2>
              <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
                Listings must describe a real property and be published by the company responsible
                for it. Watermarked photos are shown unmodified and are never covered up.
              </p>
              <Link
                href="/contact-us"
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
              >
                Ask about listing
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
