import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, MessageSquareText } from "lucide-react";
import {
  CONTACT_PLACEHOLDER,
  contactEmails,
  contactHref,
  hasAnyContactValue,
  hasContactValue,
  siteConfig,
} from "@/config/site";
import { FaqAccordion } from "@/components/info/FaqAccordion";
import { FAQ_GROUPS, FAQ_ITEM_COUNT } from "@/components/info/faq-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { buttonStyles } from "@/components/ui/button";
import { faqMetadata, frequentlyAskedQuestionsJsonLd } from "@/lib/seo/info";

export const metadata: Metadata = faqMetadata;

export default function FrequentlyAskedQuestionsPage() {
  const { contact } = siteConfig;
  const anyPopulated = hasAnyContactValue();
  const emails = contactEmails();
  const phone = hasContactValue(contact.phone) ? contact.phone : CONTACT_PLACEHOLDER;
  const phoneHref = contactHref("phone", contact.phone);
  const whatsappHref = contactHref("whatsapp", contact.whatsapp);
  const hasHours = hasContactValue(contact.officeHours);

  return (
    <div className="bg-background">
      <JsonLd data={frequentlyAskedQuestionsJsonLd()} />
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Frequently asked questions
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            Questions, answered.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
            {FAQ_ITEM_COUNT} straight answers about searching, saving, listing, billing, and this
            build — with no invented prices, contacts, or account features.
          </p>

          <nav aria-label="FAQ categories" className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {FAQ_GROUPS.map((group) => (
                <li key={group.id}>
                  <a
                    href={`#${group.id}`}
                    className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
                  >
                    {group.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        <div className="space-y-9">
          {FAQ_GROUPS.map((group) => (
            <section key={group.id} id={group.id} className="scroll-mt-28">
              <div className="mb-4 max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  {group.number} — {group.title}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
                  {group.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{group.intro}</p>
              </div>
              <FaqAccordion items={group.items} defaultOpenIndex={group.id === "start-here" ? 0 : -1} />
            </section>
          ))}
        </div>

        <section className="mt-10 rounded-2xl bg-forest p-6 text-forest-foreground lg:p-8">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div>
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold leading-tight text-forest-foreground">
                <MessageSquareText className="size-6 text-forest-muted" aria-hidden="true" />
                Talk to a real person.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-forest-muted">
                {anyPopulated
                  ? "Reach us directly by phone, email, or WhatsApp during office hours, or visit the contact page."
                  : "If the answer is not here, the contact page explains how to reach us. Company contact details are being finalised and appear as placeholders until supplied."}
              </p>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-muted">
                    Email
                  </dt>
                  <dd className="mt-0.5 space-y-0.5 font-medium text-forest-foreground">
                    {emails.length > 0 ? (
                      emails.map((email) => {
                        const href = contactHref("email", email);
                        return (
                          <div key={email}>
                            {href ? (
                              <a href={href} className="underline-offset-4 hover:underline">
                                {email}
                              </a>
                            ) : (
                              email
                            )}
                          </div>
                        );
                      })
                    ) : (
                      CONTACT_PLACEHOLDER
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-muted">
                    Phone
                  </dt>
                  <dd className="mt-0.5 font-medium text-forest-foreground">
                    {phoneHref ? (
                      <a href={phoneHref} className="tnum underline-offset-4 hover:underline">
                        {phone}
                      </a>
                    ) : (
                      phone
                    )}
                  </dd>
                </div>
                {whatsappHref ? (
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-muted">
                      WhatsApp
                    </dt>
                    <dd className="mt-0.5 font-medium text-forest-foreground">
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline-offset-4 hover:underline"
                      >
                        Chat on WhatsApp
                      </a>
                    </dd>
                  </div>
                ) : null}
                {hasHours ? (
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-muted">
                      Office hours
                    </dt>
                    <dd className="mt-0.5 font-medium text-forest-foreground">
                      {contact.officeHours}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
            <Link
              href="/contact-us"
              className={buttonStyles({ size: "lg", className: "w-full shrink-0 sm:w-auto" })}
            >
              Contact us
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
