/**
 * Pure directory presentation config.
 *
 * Kept free of loader/server imports so client components (carousel, contact
 * actions) can share the copy without pulling the upstream parser into the
 * browser bundle.
 */

export type DirectoryKind = "agents" | "developers";

export interface DirectoryCopy {
  kind: DirectoryKind;
  path: string;
  eyebrow: string;
  h1: string;
  /** Sentence continuation after the live count, e.g. "estate agents listing…". */
  intro: string;
  /** State-scoped continuation; `{state}` is replaced with the active state name. */
  introState: string;
  countNoun: string;
  countNounSingular: string;
  /** Lowercase entity noun used in aria labels, e.g. "agent" / "developer". */
  entity: string;
  profileFallbackTitle: string;
  featuredHeading: string;
  featuredSubheading: string;
  searchPlaceholder: string;
  searchStateLabel: string;
  verifiedLabel: string;
  aboutHeading: string;
  listingsHeading: string;
  contactHeading: string;
  contactPrimary: string;
  contactSecondary: string;
  contactTertiary: string;
  emptyDirectoryTitle: string;
  emptyListingsDescription: string;
  browseLabel: string;
}

export const DIRECTORY_COPY: Readonly<Record<DirectoryKind, DirectoryCopy>> = {
  agents: {
    kind: "agents",
    path: "/agents",
    eyebrow: "Estate agents",
    h1: "Real Estate Agents in Nigeria",
    intro:
      "estate agents listing properties across Nigeria. Filter by state to find a company for your search, sale or lease.",
    introState:
      "estate agents listing properties in {state}. Filter by another state or search by company name.",
    countNoun: "estate agents",
    countNounSingular: "agent",
    entity: "agent",
    profileFallbackTitle: "Agent profile",
    featuredHeading: "Featured agents",
    featuredSubheading: "Featured companies actively listing across Nigeria and beyond",
    searchPlaceholder: "Search by company name or location",
    searchStateLabel: "Filter estate agents by state",
    verifiedLabel: "Verified Agent",
    aboutHeading: "About this agency",
    listingsHeading: "Active listings",
    contactHeading: "Contact this agency",
    contactPrimary: "Contact Agent",
    contactSecondary: "Request Callback",
    contactTertiary: "Message Agency",
    emptyDirectoryTitle: "No estate agents match this search",
    emptyListingsDescription:
      "This agency has no live listings on ChrisHomes right now. Browse other estate agents while you wait.",
    browseLabel: "Browse estate agents",
  },
  developers: {
    kind: "developers",
    path: "/developers",
    eyebrow: "Property developers",
    h1: "Property Developers in Nigeria",
    intro:
      "property developers listing estates, new builds and off-plan projects across Nigeria. Filter by state to find the right developer for your purchase.",
    introState:
      "property developers listing estates, new builds and off-plan projects in {state}. Filter by another state or search by company name.",
    countNoun: "property developers",
    countNounSingular: "developer",
    entity: "developer",
    profileFallbackTitle: "Developer profile",
    featuredHeading: "Featured developers",
    featuredSubheading: "Featured developers actively listing across Nigeria and beyond",
    searchPlaceholder: "Search by company name or location",
    searchStateLabel: "Filter property developers by state",
    verifiedLabel: "Verified Developer",
    aboutHeading: "About this developer",
    listingsHeading: "Active listings",
    contactHeading: "Contact this developer",
    contactPrimary: "Contact Developer",
    contactSecondary: "Request Callback",
    contactTertiary: "Message Developer",
    emptyDirectoryTitle: "No property developers match this search",
    emptyListingsDescription:
      "This developer has no live listings on ChrisHomes right now. Browse other property developers while you wait.",
    browseLabel: "Browse property developers",
  },
};

export function directoryCopy(kind: DirectoryKind): DirectoryCopy {
  return DIRECTORY_COPY[kind];
}

/**
 * Intro continuation for the live count. An active state filter reads "in Lagos"
 * (the state name) instead of "across Nigeria"; the count stays rendered outside.
 */
export function directoryIntro(copy: DirectoryCopy, stateName: string | null): string {
  return stateName ? copy.introState.replace("{state}", stateName) : copy.intro;
}

export function profileHref(kind: DirectoryKind, slug: string): string {
  return `${DIRECTORY_COPY[kind].path}/${slug}`;
}
