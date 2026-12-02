/**
 * Central ChrisHomes site configuration.
 *
 * Company contact details and social profiles are intentionally blank (`D-005`).
 * Kingsley populates these later — never invent phone numbers, emails, addresses,
 * or link to a placeholder social account.
 */
export const siteConfig = {
  name: "ChrisHomes",
  tagline: "Find Your Next Home Across Nigeria",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://chrishomes.example.com",
  description:
    "ChrisHomes is a Nigerian property marketplace for houses, flats, land, and commercial property for sale, for rent, and short let — with verified estate agents, property developers, market trends, and area guides.",
  contact: {
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
    officeHours: "",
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
