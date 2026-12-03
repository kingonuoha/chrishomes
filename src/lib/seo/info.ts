import type { Metadata } from "next";
import { FAQ_GROUPS, FAQ_ITEM_COUNT } from "@/components/info/faq-data";
import { faqJsonLd, webPageJsonLd, type JsonLdObject } from "./jsonld";
import { buildMetadata } from "./metadata";

/**
 * Metadata + structured data for the static information, legal and utility
 * routes.
 *
 * Copy only describes what each page actually renders: blank company contact
 * fields are never restated as facts (D-005), no plan price is invented, and the
 * FAQ schema is built exclusively from the visible `faq-data.ts` questions.
 */

/** Schema.org guidance: keep a single FAQPage to at most 30 questions. */
const MAX_FAQ_SCHEMA_ENTRIES = 30;

export const aboutUsMetadata: Metadata = buildMetadata({
  title: "About ChrisHomes",
  description:
    "ChrisHomes is a Nigerian property marketplace for houses, flats, land and commercial property — live listings, estate agents, market trends and area guides.",
  path: "/about-us",
});

export const contactUsMetadata: Metadata = buildMetadata({
  title: "Contact ChrisHomes",
  description:
    "Contact ChrisHomes about a property listing, your saved shortlist or advertising. Browse the answers to common questions or open the contact form.",
  path: "/contact-us",
});

export const faqMetadata: Metadata = buildMetadata({
  title: "Frequently Asked Questions",
  description: `Straight answers to ${FAQ_ITEM_COUNT} common questions about searching, saving, listing, pricing, payments and accounts on ChrisHomes — with no invented details.`,
  path: "/frequently-asked-questions",
});

export const privacyPolicyMetadata: Metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "What this ChrisHomes build stores on your device, how its forms behave, and why there are no analytics, advertising or third-party tracking scripts.",
  path: "/privacy-policy",
});

export const termsOfUseMetadata: Metadata = buildMetadata({
  title: "Terms of Use",
  description:
    "The ground rules for using ChrisHomes — browsing, saved properties, read-only listings, unavailable payments and how property data is sourced.",
  path: "/terms-of-use",
});

/* Utility shells: canonical + `noindex, nofollow`, never advertised in the sitemap. */

export const pricingMetadata: Metadata = buildMetadata({
  title: "Pricing",
  description:
    "Compare the intended Free, Basic, Premium and Premium Plus packages for companies listing property on ChrisHomes. Online checkout is unavailable in this build.",
  path: "/pricing",
  noindex: true,
  follow: false,
});

export const postPropertyMetadata: Metadata = buildMetadata({
  title: "Post a Property",
  description:
    "See what a complete ChrisHomes listing includes — asking price, property type, location, description and photos. Publishing is unavailable in this build.",
  path: "/post-property",
  noindex: true,
  follow: false,
});

export const loginMetadata: Metadata = buildMetadata({
  title: "Sign In",
  description:
    "Sign in to ChrisHomes to manage listings and saved properties. Accounts are not active in this build, so the form shows a static notice and nothing is stored.",
  path: "/login",
  noindex: true,
  follow: false,
});

export const registerMetadata: Metadata = buildMetadata({
  title: "Create an Account",
  description:
    "Create a ChrisHomes account to publish listings and manage your company profile. Registration is not available in this build; the form shows a static notice.",
  path: "/register",
  noindex: true,
  follow: false,
});

/* Page-level structured data (the layout supplies Organization + WebSite once). */

export const aboutUsJsonLd: JsonLdObject = webPageJsonLd({
  type: "AboutPage",
  name: "About ChrisHomes",
  description:
    "ChrisHomes is a Nigerian property marketplace for houses, flats, land and commercial property, with live listings, estate agents, market trends and area guides.",
  path: "/about-us",
});

export const contactUsJsonLd: JsonLdObject = webPageJsonLd({
  type: "ContactPage",
  name: "Contact ChrisHomes",
  description:
    "Questions about a property listing, saved homes or advertising, plus links to the answers to common questions and the on-page contact form.",
  path: "/contact-us",
});

export const privacyPolicyJsonLd: JsonLdObject = webPageJsonLd({
  name: "Privacy Policy",
  description:
    "What this ChrisHomes build stores in your browser, how its forms behave, and why it loads no analytics or advertising scripts.",
  path: "/privacy-policy",
});

export const termsOfUseJsonLd: JsonLdObject = webPageJsonLd({
  name: "Terms of Use",
  description:
    "The rules for using ChrisHomes, including listing ownership, read-only property data and the unavailability of payments in this build.",
  path: "/terms-of-use",
});

/**
 * `FAQPage` from the exact questions and answers the page renders, capped at
 * 30 entries. Returns `null` when no valid pair exists.
 */
export function frequentlyAskedQuestionsJsonLd(): JsonLdObject | null {
  const items = FAQ_GROUPS.flatMap((group) => group.items).slice(0, MAX_FAQ_SCHEMA_ENTRIES);
  return faqJsonLd(items);
}
