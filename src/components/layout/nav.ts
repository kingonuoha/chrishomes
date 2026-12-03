import {
  ArrowRight,
  Briefcase,
  Building2,
  Compass,
  House,
  LandPlot,
  MessageSquare,
  Newspaper,
  Send,
  Store,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

export interface NavigationLink {
  label: string;
  href: string;
  icon?: LucideIcon;
}

export interface NavigationSection {
  label?: string;
  links: NavigationLink[];
}

export interface NavigationItem {
  label: string;
  href: string;
  sections?: NavigationSection[];
  viewAll?: NavigationLink;
}

const SALE_SECTIONS: NavigationSection[] = [
  {
    links: [
      { label: "Houses", href: "/for-sale/houses", icon: House },
      { label: "Flats & Apartments", href: "/for-sale/flats-apartments", icon: Building2 },
      { label: "Lands", href: "/for-sale/land", icon: LandPlot },
      { label: "Commercial Property", href: "/for-sale/commercial-property", icon: Store },
    ],
  },
  {
    label: "Browse by location",
    links: [
      { label: "Abuja", href: "/for-sale/abuja" },
      { label: "Lagos", href: "/for-sale/lagos" },
      { label: "Ogun", href: "/for-sale/ogun" },
      { label: "Rivers", href: "/for-sale/rivers" },
    ],
  },
];

const RENT_SECTIONS: NavigationSection[] = [
  {
    links: [
      { label: "Houses", href: "/for-rent/houses", icon: House },
      { label: "Flats & Apartments", href: "/for-rent/flats-apartments", icon: Building2 },
      { label: "Lands", href: "/for-rent/land", icon: LandPlot },
      { label: "Commercial Property", href: "/for-rent/commercial-property", icon: Store },
      { label: "Office Spaces", href: "/for-rent/office-space", icon: Briefcase },
    ],
  },
  {
    label: "Browse by location",
    links: [
      { label: "Abuja", href: "/for-rent/abuja" },
      { label: "Lagos", href: "/for-rent/lagos" },
      { label: "Ogun", href: "/for-rent/ogun" },
      { label: "Rivers", href: "/for-rent/rivers" },
    ],
  },
];

export const primaryNav: readonly NavigationItem[] = [
  {
    label: "Buy",
    href: "/for-sale",
    sections: SALE_SECTIONS,
    viewAll: {
      label: "View all properties for sale",
      href: "/for-sale",
      icon: ArrowRight,
    },
  },
  {
    label: "Rent",
    href: "/for-rent",
    sections: RENT_SECTIONS,
    viewAll: {
      label: "View all properties for rent",
      href: "/for-rent",
      icon: ArrowRight,
    },
  },
  {
    label: "Short Let",
    href: "/short-let",
  },
  {
    label: "Companies",
    href: "/estate-agents",
    sections: [
      {
        links: [
          { label: "Estate agents", href: "/estate-agents", icon: Briefcase },
          { label: "Property developers", href: "/property-developers", icon: Building2 },
          { label: "Post a request", href: "/requests/create", icon: Send },
          { label: "View property requests", href: "/requests", icon: MessageSquare },
        ],
      },
    ],
  },
  {
    label: "Requests",
    href: "/requests",
  },
  {
    label: "Market trends",
    href: "/market-trends",
    sections: [
      {
        links: [
          { label: "All market data", href: "/market-trends", icon: TrendingUp },
          { label: "Market reports", href: "/market-trends/market-reports", icon: Newspaper },
          { label: "Area guides", href: "/area-guides", icon: Compass },
        ],
      },
    ],
  },
  {
    label: "Area Guides",
    href: "/area-guides",
  },
];
