/**
 * Central ChrisHomes site configuration (`D-005`).
 *
 * Primary contact details and office hours were supplied by Kingsley;
 * unfilled fields (such as `address` and `social` profiles) remain blank
 * until provided — never invent placeholder values.
 */
export const siteConfig = {
  name: "ChrisHomes",
  tagline: "Find Your Next Home Across Nigeria",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://chrishomes.org",
  description:
    "ChrisHomes is a Nigerian property marketplace for houses, flats, land, and commercial property for sale, for rent, and short let — with verified estate agents, property developers, market trends, and area guides.",
  contact: {
    email: "info@chrishomes.org",
    secondaryEmail: "chrishomes48@gmail.com",
    phone: "+234 901 615 9413",
    whatsapp: "+234 901 615 9413",
    address: "",
    officeHours: "Mon – Sat, 8:00 AM – 5:00 PM",
  },
  social: {
    facebook: "",
    instagram: "",
    x: "",
    linkedin: "",
  },
} as const;

export type SiteConfig = typeof siteConfig;
export type ContactChannel = keyof SiteConfig["contact"];
export type SocialChannel = keyof SiteConfig["social"];

/** Copy shown wherever a company contact value has not been supplied yet. */
export const CONTACT_PLACEHOLDER = "To be updated";

/** Guard for blank-safe contact rendering (`D-005`). */
export function hasContactValue(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** True when at least one `siteConfig.contact` field is populated. */
export function hasAnyContactValue(): boolean {
  return Object.values(siteConfig.contact).some((value) => hasContactValue(value));
}

/** Ordered list of populated company emails (`info@chrishomes.org` primary, then secondary). */
export function contactEmails(): string[] {
  return [siteConfig.contact.email, siteConfig.contact.secondaryEmail].filter(hasContactValue);
}

/** Builds a clickable `mailto:`, `tel:`, or normalized `wa.me` link. */
export function contactHref(
  kind: "email" | "phone" | "whatsapp",
  value: string,
): string | null {
  if (!hasContactValue(value)) return null;

  const trimmed = value.trim();
  if (kind === "email") return `mailto:${trimmed}`;
  if (kind === "phone") return `tel:${trimmed.replace(/[^\d+]/g, "")}`;

  const digits = trimmed.replace(/\D/g, "").replace(/^0(\d{10})$/, "234$1");
  return digits.length > 0 ? `https://wa.me/${digits}` : null;
}
