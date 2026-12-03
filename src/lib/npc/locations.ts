import type { LocationSuggestion } from "@/types/property";

/**
 * Curated Nigerian location taxonomy.
 *
 * Slugs mirror the slugs the upstream marketplace uses in its listing routes so
 * that route parsing and autocomplete stay interchangeable. Everything here is
 * static data: no network calls, no fuzzy-match dependency.
 */

export interface StateTaxonomy {
  name: string;
  slug: string;
  capital: string;
  region: string;
  aliases?: string[];
}

export interface LocalityTaxonomy {
  name: string;
  slug: string;
  stateName: string;
  stateSlug: string;
  aliases?: string[];
}

interface StateSeed {
  name: string;
  slug: string;
  capital: string;
  region: string;
  aliases?: string[];
  localities: string[];
}

const STATE_SEEDS: readonly StateSeed[] = [
  {
    name: "Abia",
    slug: "abia",
    capital: "Umuahia",
    region: "South East",
    localities: ["Umuahia", "Aba", "Arochukwu", "Ohafia", "Isuikwuato"],
  },
  {
    name: "Adamawa",
    slug: "adamawa",
    capital: "Yola",
    region: "North East",
    localities: ["Yola", "Jimeta", "Mubi", "Numan", "Ganye"],
  },
  {
    name: "Akwa Ibom",
    slug: "akwa-ibom",
    capital: "Uyo",
    region: "South South",
    localities: [
      "Uyo",
      "Eket",
      "Ikot Ekpene",
      "Abak",
      "Ikot Abasi",
      "Oron",
      "Itam",
      "Mbiaobong",
      "Ibesikpo Asutan",
      "Etinan",
    ],
  },
  {
    name: "Anambra",
    slug: "anambra",
    capital: "Awka",
    region: "South East",
    localities: [
      "Awka",
      "Onitsha",
      "Nnewi",
      "Ekwulobia",
      "Ihiala",
      "Ogidi",
      "Obosi",
      "Nkpor",
      "Amawbia",
      "Agu Awka",
    ],
  },
  {
    name: "Bauchi",
    slug: "bauchi",
    capital: "Bauchi",
    region: "North East",
    localities: ["Bauchi", "Azare", "Misau", "Tafawa Balewa", "Ningi"],
  },
  {
    name: "Bayelsa",
    slug: "bayelsa",
    capital: "Yenagoa",
    region: "South South",
    localities: ["Yenagoa", "Otuoke", "Sagbama", "Brass", "Amassoma"],
  },
  {
    name: "Benue",
    slug: "benue",
    capital: "Makurdi",
    region: "North Central",
    localities: ["Makurdi", "Gboko", "Otukpo", "Vandeikya", "Katsina-Ala"],
  },
  {
    name: "Borno",
    slug: "borno",
    capital: "Maiduguri",
    region: "North East",
    localities: ["Maiduguri", "Biu", "Bama", "Konduga", "Dikwa"],
  },
  {
    name: "Cross River",
    slug: "cross-river",
    capital: "Calabar",
    region: "South South",
    localities: ["Calabar", "Ugep", "Ikom", "Obudu", "Ogoja"],
  },
  {
    name: "Delta",
    slug: "delta",
    capital: "Asaba",
    region: "South South",
    localities: [
      "Asaba",
      "Warri",
      "Effurun",
      "Ughelli",
      "Sapele",
      "Agbor",
      "Okpanam",
      "Ibusa",
      "Ozoro",
      "Kwale",
    ],
  },
  {
    name: "Ebonyi",
    slug: "ebonyi",
    capital: "Abakaliki",
    region: "South East",
    localities: ["Abakaliki", "Afikpo", "Onueke", "Ishiagu", "Uburu"],
  },
  {
    name: "Edo",
    slug: "edo",
    capital: "Benin City",
    region: "South South",
    localities: [
      "Benin City",
      "GRA",
      "Ugbowo",
      "Sapon",
      "Ikpoba Hill",
      "Oredo",
      "Uselu",
      "Ekpoma",
      "Auchi",
      "Uromi",
    ],
  },
  {
    name: "Ekiti",
    slug: "ekiti",
    capital: "Ado-Ekiti",
    region: "South West",
    localities: ["Ado-Ekiti", "Ikere-Ekiti", "Ikole-Ekiti", "Emure-Ekiti", "Omuo-Ekiti"],
  },
  {
    name: "Enugu",
    slug: "enugu",
    capital: "Enugu",
    region: "South East",
    localities: [
      "Enugu",
      "GRA",
      "Independence Layout",
      "Trans-Ekulu",
      "New Haven",
      "Uwani",
      "Abakpa",
      "Emene",
      "Nsukka",
      "Ngwo",
    ],
  },
  {
    name: "Abuja (FCT)",
    slug: "abuja",
    capital: "Abuja",
    region: "North Central",
    aliases: ["fct", "federal capital territory"],
    localities: [
      "Maitama",
      "Wuse",
      "Garki",
      "Gwarinpa",
      "Guzape",
      "Jahi",
      "Katampe",
      "Asokoro",
      "Lugbe",
      "Kubwa",
      "Jabi",
      "Life Camp",
      "Wuse II",
      "Utako",
      "Kado",
      "Dawaki",
      "Gudu",
      "Apo",
    ],
  },
  {
    name: "Gombe",
    slug: "gombe",
    capital: "Gombe",
    region: "North East",
    localities: ["Gombe", "Kaltungo", "Billiri", "Bajoga", "Dukku"],
  },
  {
    name: "Imo",
    slug: "imo",
    capital: "Owerri",
    region: "South East",
    localities: ["Owerri", "Orlu", "Okigwe", "Mbaise", "Oguta", "Nekede"],
  },
  {
    name: "Jigawa",
    slug: "jigawa",
    capital: "Dutse",
    region: "North West",
    localities: ["Dutse", "Gumel", "Hadejia", "Birnin Kudu", "Kazaure"],
  },
  {
    name: "Kaduna",
    slug: "kaduna",
    capital: "Kaduna",
    region: "North West",
    localities: [
      "Kaduna",
      "Barnawa",
      "Malali",
      "Ungwan Rimi",
      "Tudun Wada",
      "Sabo",
      "Rigasa",
      "Kaduna North",
      "Kaduna South",
      "Zaria",
    ],
  },
  {
    name: "Kano",
    slug: "kano",
    capital: "Kano",
    region: "North West",
    localities: [
      "Kano",
      "Nasarawa GRA",
      "Tarauni",
      "Fagge",
      "Dala",
      "Gwale",
      "Ungogo",
      "Wudil",
      "Gwarzo",
      "Bichi",
    ],
  },
  {
    name: "Katsina",
    slug: "katsina",
    capital: "Katsina",
    region: "North West",
    localities: ["Katsina", "Daura", "Funtua", "Malumfashi", "Dutsin-Ma"],
  },
  {
    name: "Kebbi",
    slug: "kebbi",
    capital: "Birnin Kebbi",
    region: "North West",
    localities: ["Birnin Kebbi", "Argungu", "Yauri", "Jega", "Zuru"],
  },
  {
    name: "Kogi",
    slug: "kogi",
    capital: "Lokoja",
    region: "North Central",
    localities: ["Lokoja", "Okene", "Idah", "Kabba", "Ankpa"],
  },
  {
    name: "Kwara",
    slug: "kwara",
    capital: "Ilorin",
    region: "North Central",
    localities: ["Ilorin", "Offa", "Oke-Ero", "Jebba", "Patigi"],
  },
  {
    name: "Lagos",
    slug: "lagos",
    capital: "Ikeja",
    region: "South West",
    localities: [
      "Lekki",
      "Ikoyi",
      "Victoria Island",
      "Ikeja",
      "Ajah",
      "Yaba",
      "Surulere",
      "Ikate",
      "Ikota",
      "Igbo Efon",
      "Lekki Phase 1",
      "Magodo",
      "Gbagada",
      "Ogba",
      "Agege",
      "Alimosho",
      "Festac",
      "Amuwo Odofin",
      "Ibeju-Lekki",
      "Sangotedo",
      "Chevron",
      "Orchid",
      "Ikate Elegushi",
      "Agungi",
      "Osapa London",
      "Ajiran",
      "Badore",
      "Ikorodu",
      "Epe",
      "Lagos Island",
      "Apapa",
      "Maryland",
      "Ojota",
      "Ketu",
      "Mushin",
      "Oshodi",
      "Isolo",
      "Ojo",
    ],
  },
  {
    name: "Nasarawa",
    slug: "nasarawa",
    capital: "Lafia",
    region: "North Central",
    localities: ["Lafia", "Keffi", "Karu", "Akwanga", "Nasarawa"],
  },
  {
    name: "Niger",
    slug: "niger",
    capital: "Minna",
    region: "North Central",
    localities: ["Minna", "Bida", "Suleja", "Kontagora", "Lapai"],
  },
  {
    name: "Ogun",
    slug: "ogun",
    capital: "Abeokuta",
    region: "South West",
    localities: [
      "Abeokuta",
      "Sagamu",
      "Ota",
      "Ijebu Ode",
      "Ibafo",
      "Mowe",
      "Sango Ota",
      "Akute",
      "Magboro",
      "Arepo",
      "Simawa",
      "Ijoko",
      "Agbara",
      "Ifo",
      "Ewekoro",
    ],
  },
  {
    name: "Ondo",
    slug: "ondo",
    capital: "Akure",
    region: "South West",
    localities: ["Akure", "Ondo City", "Owo", "Ikare-Akoko", "Okitipupa"],
  },
  {
    name: "Osun",
    slug: "osun",
    capital: "Osogbo",
    region: "South West",
    localities: ["Osogbo", "Ile-Ife", "Ilesa", "Ede", "Iwo"],
  },
  {
    name: "Oyo",
    slug: "oyo",
    capital: "Ibadan",
    region: "South West",
    localities: [
      "Ibadan",
      "Bodija",
      "Jericho",
      "Akobo",
      "Ring Road",
      "Ibadan North",
      "Ibadan South West",
      "Molete",
      "Dugbe",
      "Challenge",
      "Egbeda",
      "Ojoo",
      "Iwo Road",
      "Apata",
    ],
  },
  {
    name: "Plateau",
    slug: "plateau",
    capital: "Jos",
    region: "North Central",
    localities: ["Jos", "Bukuru", "Pankshin", "Shendam", "Barkin Ladi"],
  },
  {
    name: "Rivers",
    slug: "rivers",
    capital: "Port Harcourt",
    region: "South South",
    localities: [
      "Port Harcourt",
      "Obio-Akpor",
      "Trans-Amadi",
      "Old GRA",
      "New GRA",
      "Rumuokoro",
      "Woji",
      "Eleme",
      "Bonny",
      "Ikwerre",
      "Oyigbo",
    ],
  },
  {
    name: "Sokoto",
    slug: "sokoto",
    capital: "Sokoto",
    region: "North West",
    localities: ["Sokoto", "Tambuwal", "Illela", "Gwadabawa", "Wurno"],
  },
  {
    name: "Taraba",
    slug: "taraba",
    capital: "Jalingo",
    region: "North East",
    localities: ["Jalingo", "Wukari", "Bali", "Serti", "Takum"],
  },
  {
    name: "Yobe",
    slug: "yobe",
    capital: "Damaturu",
    region: "North East",
    localities: ["Damaturu", "Potiskum", "Nguru", "Geidam", "Gashua"],
  },
  {
    name: "Zamfara",
    slug: "zamfara",
    capital: "Gusau",
    region: "North West",
    localities: ["Gusau", "Kaura Namoda", "Talata Mafara", "Zurmi", "Anka"],
  },
];

const LOCALITY_ALIASES: Record<string, string[]> = {
  "wuse-ii": ["wuse-2", "wuse-two"],
  "port-harcourt": ["ph"],
  "victoria-island": ["vi"],
  "ikeja": ["ikeja-gra"],
};

export function slugifyLocation(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeQuerySlug(value: string): string {
  return normalizeText(value).replace(/\s+/g, "-");
}

export const STATE_TAXONOMY: readonly StateTaxonomy[] = STATE_SEEDS.map(
  ({ name, slug, capital, region, aliases }) => ({ name, slug, capital, region, aliases }),
);

const stateByName = new Map(STATE_SEEDS.map((entry) => [entry.slug, entry]));

const LOCALITY_TAXONOMY_BUILDER: LocalityTaxonomy[] = [];
for (const state of STATE_SEEDS) {
  const seen = new Set<string>();
  for (const name of state.localities) {
    const slug = slugifyLocation(name);
    if (!slug || seen.has(slug)) {
      continue;
    }
    seen.add(slug);
    LOCALITY_TAXONOMY_BUILDER.push({
      name,
      slug,
      stateName: state.name,
      stateSlug: state.slug,
      aliases: LOCALITY_ALIASES[slug],
    });
  }
}

export const LOCALITY_TAXONOMY: readonly LocalityTaxonomy[] = LOCALITY_TAXONOMY_BUILDER;

const localitiesByState = new Map<string, LocalityTaxonomy[]>();
for (const locality of LOCALITY_TAXONOMY) {
  const bucket = localitiesByState.get(locality.stateSlug) ?? [];
  bucket.push(locality);
  localitiesByState.set(locality.stateSlug, bucket);
}

export const STATE_SLUGS: ReadonlySet<string> = new Set(STATE_TAXONOMY.map((state) => state.slug));
export const LOCALITY_SLUGS: ReadonlySet<string> = new Set(
  LOCALITY_TAXONOMY.map((locality) => locality.slug),
);

export function isStateSlug(value: string): boolean {
  return STATE_SLUGS.has(value);
}

export function isLocalitySlug(value: string): boolean {
  return LOCALITY_SLUGS.has(value);
}

export function findState(slug: string): StateTaxonomy | undefined {
  return STATE_TAXONOMY.find((state) => state.slug === slug);
}

export function findLocality(
  stateSlug: string,
  localitySlug: string,
): LocalityTaxonomy | undefined {
  const candidates = localitiesByState.get(stateSlug) ?? [];
  return candidates.find(
    (locality) =>
      locality.slug === localitySlug || (locality.aliases?.includes(localitySlug) ?? false),
  );
}

function matchesAlias(value: string, aliases: readonly string[] | undefined): boolean {
  return aliases?.some((alias) => normalizeQuerySlug(alias) === value) ?? false;
}

function scoreCandidate(
  queryText: string,
  querySlug: string,
  name: string,
  slug: string,
  aliases?: readonly string[],
): number {
  if (slug === querySlug || matchesAlias(querySlug, aliases)) {
    return 0;
  }
  if (slug.startsWith(querySlug)) {
    return 1;
  }

  const nameWords = normalizeText(name).split(" ");
  const slugWords = slug.split("-");
  if (
    nameWords.some((word) => word.startsWith(queryText)) ||
    slugWords.some((word) => word.startsWith(queryText))
  ) {
    return 2;
  }
  if (normalizeText(name).includes(queryText) || slug.includes(querySlug)) {
    return 3;
  }
  return -1;
}

interface RankedSuggestion {
  suggestion: LocationSuggestion;
  score: number;
}

/**
 * Ranked local search across the curated state/locality taxonomy.
 * Exact slug > slug prefix > word prefix > substring, states before localities on ties.
 */
export function searchLocations(query: string, limit = 8): LocationSuggestion[] {
  const queryText = normalizeText(query);
  const querySlug = normalizeQuerySlug(query);
  if (!queryText || !querySlug) {
    return [];
  }

  const ranked: RankedSuggestion[] = [];
  const seen = new Set<string>();

  for (const state of STATE_TAXONOMY) {
    const key = `state:${state.slug}`;
    const score = scoreCandidate(queryText, querySlug, state.name, state.slug, state.aliases);
    if (score < 0 || seen.has(key)) {
      continue;
    }
    seen.add(key);
    ranked.push({
      score,
      suggestion: {
        name: state.name,
        slug: state.slug,
        stateName: state.name,
        stateSlug: state.slug,
        type: "state",
        href: `/for-sale/${state.slug}`,
      },
    });
  }

  for (const locality of LOCALITY_TAXONOMY) {
    const key = `locality:${locality.stateSlug}:${locality.slug}`;
    const score = scoreCandidate(
      queryText,
      querySlug,
      locality.name,
      locality.slug,
      locality.aliases,
    );
    if (score < 0 || seen.has(key)) {
      continue;
    }
    seen.add(key);
    ranked.push({
      score,
      suggestion: {
        name: locality.name,
        slug: locality.slug,
        stateName: locality.stateName,
        stateSlug: locality.stateSlug,
        type: "locality",
        href: `/for-sale/${locality.stateSlug}/${locality.slug}`,
      },
    });
  }

  ranked.sort((left, right) => {
    if (left.score !== right.score) {
      return left.score - right.score;
    }
    if (left.suggestion.type !== right.suggestion.type) {
      return left.suggestion.type === "state" ? -1 : 1;
    }
    return left.suggestion.name.localeCompare(right.suggestion.name);
  });

  const boundedLimit = Math.min(Math.max(Math.trunc(limit) || 8, 1), 20);
  return ranked.slice(0, boundedLimit).map((entry) => entry.suggestion);
}

/** State capital lookup used by route labels and tests. */
export function stateCapital(slug: string): string | null {
  const state = STATE_TAXONOMY.find((entry) => entry.slug === slug);
  return state ? stateByName.get(state.slug)?.capital ?? null : null;
}
