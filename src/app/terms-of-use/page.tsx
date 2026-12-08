import type { Metadata } from "next";
import { LegalPage } from "@/components/info/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { contactEmails, hasContactValue, siteConfig } from "@/config/site";
import { termsOfUseJsonLd, termsOfUseMetadata } from "@/lib/seo/info";

export const metadata: Metadata = termsOfUseMetadata;

export default function TermsOfUsePage() {
  const { contact } = siteConfig;
  const contactChannels = [...contactEmails(), contact.phone]
    .filter(hasContactValue)
    .join(" or ");
  const contactParagraph = contactChannels
    ? `For questions about these terms, reach ChrisHomes via ${contactChannels} or use the direct links on the contact page.`
    : "Company contact details are being finalised and appear as “To be updated” placeholders until supplied. Use the contact page for the current channels.";

  return (
    <>
      <JsonLd data={termsOfUseJsonLd} />
      <LegalPage
        eyebrow="Terms"
        title="Terms of use"
        intro="The ground rules for using this ChrisHomes build, written in plain language."
        updated="3 December 2026"
        sections={[
          {
            heading: "What ChrisHomes is",
            paragraphs: [
              "ChrisHomes is a property listing and search platform. We are not an estate agent, landlord, developer, or party to any sale or lease. Listings are published by the companies responsible for the properties, and those companies are responsible for their accuracy, availability, and terms.",
            ],
          },
          {
            heading: "Using the site",
            paragraphs: [
              "You may browse, search, filter, and save properties for your own personal use. Do not scrape the site at volume, attempt to bypass access controls, interfere with the service, or use listing data to mislead other people.",
              "You are responsible for checking a property, its price, its title, and the company listing it before making any payment or signing any agreement.",
            ],
          },
          {
            heading: "Accounts, payments, and subscriptions",
            paragraphs: [
              "Account registration, sign-in, online payments, boosts, featured placement, and subscription checkout are not available in this build. Every payment or plan button displays a static notice and no charge can be made.",
              "Nothing on the Pricing page is an offer capable of acceptance. Plan descriptions are indicative and prices are not published.",
            ],
          },
          {
            heading: "Content and availability",
            paragraphs: [
              "Listings, market trends, and area guides are read from a live upstream feed and can change or disappear between refreshes. The site is provided as-is, and we do not guarantee uninterrupted access or that every listing will remain available.",
              "Property images are displayed as supplied by the listing company. ChrisHomes does not alter or cover watermarks.",
            ],
          },
          {
            heading: "Changes and contact",
            paragraphs: [
              "We may update these terms as the product changes. The date at the top of this page shows the latest revision.",
              contactParagraph,
            ],
          },
        ]}
      />
    </>
  );
}
