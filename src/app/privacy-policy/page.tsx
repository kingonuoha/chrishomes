import type { Metadata } from "next";
import { LegalPage } from "@/components/info/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { contactEmails, hasContactValue, siteConfig } from "@/config/site";
import { privacyPolicyJsonLd, privacyPolicyMetadata } from "@/lib/seo/info";

export const metadata: Metadata = privacyPolicyMetadata;

export default function PrivacyPolicyPage() {
  const { contact } = siteConfig;
  const contactChannels = [...contactEmails(), contact.phone]
    .filter(hasContactValue)
    .join(" or ");
  const contactSummary = contactChannels
    ? `You can reach ChrisHomes via ${contactChannels}, or through the direct links on the contact page.`
    : "Company contact details are still being finalised. Until they are supplied in the site configuration, the contact page shows “To be updated” placeholders rather than invented addresses or phone numbers.";

  return (
    <>
      <JsonLd data={privacyPolicyJsonLd} />
      <LegalPage
        eyebrow="Privacy"
        title="Privacy policy"
        intro="A short, honest description of what this ChrisHomes build stores and what it does not."
        updated="3 December 2026"
        sections={[
          {
            heading: "What this site stores on your device",
            paragraphs: [
              "ChrisHomes stores three things in your browser's local storage: the properties you save, your colour-theme choice, and your preferred display currency. These values stay in this browser on this device and are not sent to a ChrisHomes server.",
              "You can clear them at any time by removing saved properties individually, or by clearing site data in your browser settings.",
            ],
          },
          {
            heading: "Forms and account data",
            paragraphs: [
              "Account registration, sign-in, property alerts, contact messages, and property publishing are not active in this build. The forms validate what you type, then show a static error notice. Nothing is transmitted, stored on a server, or shared with a third party.",
              "Because no accounts are created, ChrisHomes does not hold passwords, profile records, or billing details for visitors.",
            ],
          },
          {
            heading: "Cookies, analytics, and advertising",
            paragraphs: [
              "This build sets no analytics cookies and loads no third-party tracking, advertising, or session-replay scripts. There are no ad slots or sponsored embeds.",
              "Theme and currency preferences use local storage rather than cookies so they can be applied before the page paints.",
            ],
          },
          {
            heading: "Links to other companies",
            paragraphs: [
              "Property listings name the estate agent or property developer responsible for them. If you contact a company directly, that company controls the personal information you share and its own privacy policy applies.",
            ],
          },
          {
            heading: "Contact",
            paragraphs: [contactSummary],
          },
        ]}
      />
    </>
  );
}
