import type { FaqItem } from "./FaqAccordion";

export interface FaqGroup {
  id: string;
  number: string;
  title: string;
  intro: string;
  items: readonly FaqItem[];
}

/**
 * ChrisHomes FAQ copy. Answers describe this build honestly: browsing and
 * local saving work, while alerts, accounts, messaging, and payments show the
 * locked static error state.
 */
export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: "start-here",
    number: "01",
    title: "Start here",
    intro: "New to ChrisHomes? These are the first things people ask.",
    items: [
      {
        question: "What is ChrisHomes?",
        answer:
          "ChrisHomes is a Nigerian property marketplace. Estate agents, landlords, and property developers publish houses, flats, land, and commercial property for sale, for rent, and short let — and people searching for a home can browse, compare, and shortlist those listings in one place.",
      },
      {
        question: "Is ChrisHomes an estate agent?",
        answer:
          "No. ChrisHomes is a listing platform, not an estate agent. We do not own, sell, or let the properties shown on the site. The company named on each listing is responsible for the property, its price, and its availability.",
      },
      {
        question: "Do I need an account to browse?",
        answer:
          "No. You can search, filter, and view every live listing without signing in. Saved properties are kept in this browser on this device, so you can build a shortlist without creating an account.",
      },
      {
        question: "Which parts of Nigeria do you cover?",
        answer:
          "Coverage follows the companies publishing on ChrisHomes. Listings are concentrated in the major cities, and every state or locality with live inventory can be reached through the search filters. Use the state and locality filters on any search page, or browse the area guides, to see what is live in a specific place.",
      },
      {
        question: "How current are the listings?",
        answer:
          "Listings are loaded live from the companies publishing them and refreshed periodically. Availability can still change between refreshes, so confirm the property, price, and viewing arrangements with the listing company before you travel.",
      },
    ],
  },
  {
    id: "finding-the-right-place",
    number: "02",
    title: "Finding the right place",
    intro: "Searching, shortlisting, and what happens when you enquire.",
    items: [
      {
        question: "How do I refine a search?",
        answer:
          "Open any Buy, Rent, or Short Let search and use the filters for location, property type, price range, bedrooms, and amenities such as furnished, serviced, or shared. You can combine filters, clear individual chips, and change the sort order without losing the rest of your search.",
      },
      {
        question: "How do I save a property?",
        answer:
          "Select the heart on a property card or detail page. The listing is stored in this browser and appears under Saved properties. Nothing is sent to ChrisHomes and the shortlist does not sync between devices.",
      },
      {
        question: "Can I get alerts when new listings match?",
        answer:
          "Property alerts are not available in this build. The alert controls on search results show a static notice instead of creating a subscription, and no email address is stored.",
      },
      {
        question: "How do I contact the company listing a property?",
        answer:
          "Each listing shows the agent or developer, their office area, and read-only contact actions. In this build the call, message, and callback actions display a static notice rather than sending anything, so use the company details shown on the listing when the contact channel is available.",
      },
      {
        question: "Why do some listings have few photos or details?",
        answer:
          "The company publishing the listing decides what to upload. Some provide a full photo set and specification list, while others publish the basics only. If something important is missing, treat it as a question to ask the company before arranging a viewing.",
      },
      {
        question: "Are the prices negotiable?",
        answer:
          "ChrisHomes does not set or negotiate prices. Asking prices and rent periods come from the listing company, and any negotiation happens directly between you and that company.",
      },
    ],
  },
  {
    id: "for-agents-and-developers",
    number: "03",
    title: "For agents and developers",
    intro: "Publishing, profiles, and how company listings appear.",
    items: [
      {
        question: "How do I list a property?",
        answer:
          "Open Post a property to see the listing form and the information a complete listing needs. Publishing is not available in this build: the Publish property button shows a static notice and nothing is submitted.",
      },
      {
        question: "What does it cost to advertise?",
        answer:
          "The Pricing page outlines the intended Free, Basic, Premium, and Premium Plus packages. Prices are not published and no plan can be purchased in this build. Every Choose plan button opens a static payment-unavailable notice.",
      },
      {
        question: "Can I manage my company profile?",
        answer:
          "Company profiles are currently read-only. Account tools for editing an agency or developer profile, team members, and listing ownership are not available in this build.",
      },
      {
        question: "How are verified badges decided?",
        answer:
          "Verified labels come from the listing data supplied by the company and are shown as read-only metadata. ChrisHomes does not independently inspect every property or guarantee a company's work, so always do your own checks before paying or signing anything.",
      },
    ],
  },
  {
    id: "billing-and-subscriptions",
    number: "04",
    title: "Billing and subscriptions",
    intro: "What can be paid for, and what cannot, in this build.",
    items: [
      {
        question: "How much do the plans cost?",
        answer:
          "Plan prices are not published yet. The Pricing page describes the intended package structure only, and the paid plans are marked Contact sales rather than showing an invented amount.",
      },
      {
        question: "Can I pay online?",
        answer:
          "No. Online payments, card checkout, boosts, and upgrades are unavailable. Every payment button shows the same static message: an error occurred and online payments are currently unavailable.",
      },
      {
        question: "Do you charge people searching for a home?",
        answer:
          "No. Browsing, searching, saving properties, reading area guides, and viewing market trends are free and do not require an account. ChrisHomes never asks buyers or renters for payment.",
      },
      {
        question: "What happens if I click Choose plan?",
        answer:
          "A dialog opens with the static payment-unavailable message. No checkout starts, no card details are requested, and no subscription is created.",
      },
    ],
  },
  {
    id: "your-account",
    number: "05",
    title: "Your account",
    intro: "Signing in, saved data, and privacy.",
    items: [
      {
        question: "How do I create an account?",
        answer:
          "The Register page shows the intended account experience, but registration is not available in this build. Submitting the form displays a static notice; no account is created and no password is stored.",
      },
      {
        question: "I forgot my password. What now?",
        answer:
          "Password reset is not available because accounts are not active in this build. The sign-in and forgot-password controls show the same static notice instead of sending an email.",
      },
      {
        question: "How do I remove a saved property?",
        answer:
          "Select the filled heart on the property card or detail page to remove it from Saved properties. You can also clear this site's browser storage to remove every saved item at once.",
      },
      {
        question: "Where is my saved data stored?",
        answer:
          "Saved properties, your theme choice, and your currency choice are stored in this browser using local storage. They are not sent to a ChrisHomes server and do not follow you to another device.",
      },
      {
        question: "Is my data used for advertising?",
        answer:
          "No. ChrisHomes runs no advertising network and no analytics or tracking scripts in this build. There are no ad slots, third-party pixels, or cross-site trackers on the site.",
      },
    ],
  },
] as const;

export const FAQ_ITEM_COUNT = FAQ_GROUPS.reduce((total, group) => total + group.items.length, 0);
