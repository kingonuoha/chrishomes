import Link from "next/link";
import { ChevronUp } from "lucide-react";
import { CONTACT_PLACEHOLDER, hasContactValue, siteConfig } from "@/config/site";
import { SiteLogo } from "./SiteLogo";

interface FooterLink {
  label: string;
  href: string;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    title: "Popular property",
    links: [
      { label: "Houses for sale", href: "/for-sale/houses" },
      { label: "Flats & apartments for sale", href: "/for-sale/flats-apartments" },
      { label: "Land for sale", href: "/for-sale/land" },
      { label: "Houses for rent", href: "/for-rent/houses" },
      { label: "Short let homes", href: "/short-let" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Market trends", href: "/market-trends" },
      { label: "Area guides", href: "/area-guides" },
      { label: "Estate agents", href: "/estate-agents" },
      { label: "Property developers", href: "/property-developers" },
      { label: "Saved properties", href: "/saved" },
    ],
  },
  {
    title: "Advertise",
    links: [
      { label: "Post a property", href: "/post-property" },
      { label: "Post a request", href: "/requests/create" },
      { label: "View property requests", href: "/requests" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Contact us", href: "/contact-us" },
      { label: "Frequently asked questions", href: "/frequently-asked-questions" },
      { label: "About us", href: "/about-us" },
      { label: "Advertise with us", href: "/post-property" },
    ],
  },
];

function contactHref(kind: "email" | "phone" | "whatsapp", value: string): string | null {
  if (!hasContactValue(value)) return null;

  if (kind === "email") return `mailto:${value}`;
  if (kind === "phone") return `tel:${value.replace(/[^\d+]/g, "")}`;
  return `https://wa.me/${value.replace(/\D/g, "")}`;
}

export function Footer() {
  const { contact } = siteConfig;

  const contactRows: readonly {
    label: string;
    value: string;
    href: string | null;
    external?: boolean;
  }[] = [
    { label: "Email", value: contact.email, href: contactHref("email", contact.email) },
    { label: "Phone", value: contact.phone, href: contactHref("phone", contact.phone) },
    {
      label: "WhatsApp",
      value: contact.whatsapp,
      href: contactHref("whatsapp", contact.whatsapp),
      external: true,
    },
    { label: "Office", value: contact.address, href: null },
    { label: "Hours", value: contact.officeHours, href: null },
  ];

  return (
    <footer className="border-t border-forest-foreground/10 bg-forest text-forest-foreground">
      <div className="container-page py-14">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]">
          <div className="space-y-7">
            <SiteLogo tone="inverse" />
            <p className="max-w-sm text-sm leading-6 text-forest-muted">
              ChrisHomes brings houses, flats, land, and commercial property together across
              Nigeria — with live listings, verified agents, market trends, and area guides.
            </p>

            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-forest-muted">
                Company details
              </h2>
              <dl className="mt-3 space-y-2 text-sm">
                {contactRows.map((row) => {
                  const isSet = hasContactValue(row.value);

                  return (
                    <div key={row.label} className="flex gap-3">
                      <dt className="w-16 shrink-0 text-forest-muted">{row.label}</dt>
                      <dd className={isSet ? "text-forest-foreground/85" : "text-forest-muted"}>
                        {isSet && row.href ? (
                          <a
                            href={row.href}
                            className="underline-offset-4 hover:text-forest-foreground hover:underline"
                            {...(row.external
                              ? { target: "_blank", rel: "noopener noreferrer" }
                              : {})}
                          >
                            {row.value}
                          </a>
                        ) : isSet ? (
                          row.value
                        ) : (
                          <span className="italic">{CONTACT_PLACEHOLDER}</span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-forest-muted">
                {column.title}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-forest-muted transition-colors hover:text-forest-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-forest-foreground/15 pt-6 text-xs text-forest-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ChrisHomes. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy-policy" className="transition-colors hover:text-forest-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms-of-use" className="transition-colors hover:text-forest-foreground">
              Terms of Use
            </Link>
            <a
              href="#top"
              aria-label="Back to top"
              className="grid size-8 place-items-center rounded-full border border-forest-foreground/25 text-forest-muted transition-colors hover:border-forest-foreground/50 hover:text-forest-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-foreground/60"
            >
              <ChevronUp className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
