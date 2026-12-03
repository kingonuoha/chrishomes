import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, HelpCircle } from "lucide-react";
import { ContactForm } from "@/components/info/ContactForm";
import { ContactDetails } from "@/components/info/ContactDetails";
import { FAQ_GROUPS } from "@/components/info/faq-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { contactUsJsonLd, contactUsMetadata } from "@/lib/seo/info";

export const metadata: Metadata = contactUsMetadata;

export default function ContactPage() {
  return (
    <div className="bg-background">
      <JsonLd data={contactUsJsonLd} />
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Contact ChrisHomes
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            Get in touch.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
            Questions about a listing, your saved properties, or advertising with ChrisHomes? Send a
            message or check the answers below.
          </p>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Send us a message
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Messages are not delivered in this build. A valid submit shows the clean static error
              notice and nothing is stored.
            </p>
            <ContactForm className="mt-4" />
          </div>

          <aside className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <HelpCircle className="size-4 text-primary" aria-hidden="true" />
                You might find your answer here.
              </h2>
              <ul className="mt-3 space-y-1.5">
                {FAQ_GROUPS.map((group) => (
                  <li key={group.id}>
                    <Link
                      href={`/frequently-asked-questions#${group.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <span>{group.title}</span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/frequently-asked-questions"
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
              >
                Read every question
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <ContactDetails title="Company details" />
          </aside>
        </div>
      </div>
    </div>
  );
}
