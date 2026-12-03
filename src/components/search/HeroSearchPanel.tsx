import { propertyTypeOptions, type PropertyTypeOption } from "./property-types";
import { HeroSearchForm, type HeroTypeOptions } from "./HeroSearchForm";

const LAND_TYPES: readonly PropertyTypeOption[] = propertyTypeOptions("for-sale").filter(
  (option) => option.value === "land",
);

/**
 * Server wrapper: the category-aware type catalogue is resolved from the
 * backend contract on the server and passed to the client form as data, so the
 * parser module (and cheerio) never enters the browser bundle.
 */
export function HeroSearchPanel() {
  const optionsByTab: HeroTypeOptions = {
    buy: propertyTypeOptions("for-sale"),
    rent: propertyTypeOptions("for-rent"),
    "short-let": propertyTypeOptions("short-let"),
    land: LAND_TYPES,
  };

  return <HeroSearchForm optionsByTab={optionsByTab} />;
}
