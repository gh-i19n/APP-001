import type { ProviderCategory } from "@eventorch/api/contracts/orchestration";
import type { VendorDiscoveryCategory } from "@eventorch/api/contracts/vendor-discovery";

export interface VendorScopeOption {
  readonly label: string;
  readonly discoveryCategory: VendorDiscoveryCategory;
  readonly providerCategory: ProviderCategory;
}

const CATEGORY_RULES: ReadonlyArray<{
  readonly pattern: RegExp;
  readonly discoveryCategory: VendorDiscoveryCategory;
  readonly providerCategory: ProviderCategory;
}> = [
  // Match the specific service before broad venue wording, e.g. "Venue
  // security and access coordination" must be categorized as SECURITY.
  {
    pattern: /security|guard|access control/i,
    discoveryCategory: "STAFFING",
    providerCategory: "SECURITY",
  },
  {
    pattern: /venue|conference|meeting space/i,
    discoveryCategory: "VENUE",
    providerCategory: "VENUE",
  },
  {
    pattern: /cater|food|beverage/i,
    discoveryCategory: "CATERING",
    providerCategory: "CATERING",
  },
  {
    pattern: /production|sound|audio|visual|stage|lighting/i,
    discoveryCategory: "PRODUCTION",
    providerCategory: "AUDIO_VISUAL",
  },
  {
    pattern: /photo/i,
    discoveryCategory: "PHOTOGRAPHY",
    providerCategory: "PHOTOGRAPHY",
  },
  {
    pattern: /flori|flower/i,
    discoveryCategory: "FLORIST",
    providerCategory: "DECORATION",
  },
  {
    pattern: /decor|styling|furniture/i,
    discoveryCategory: "DECOR",
    providerCategory: "DECORATION",
  },
  {
    pattern: /transport|transfer|shuttle|vehicle/i,
    discoveryCategory: "TRANSPORT",
    providerCategory: "TRANSPORTATION",
  },
  {
    pattern: /staff|hostess|crew|usher/i,
    discoveryCategory: "STAFFING",
    providerCategory: "STAFFING",
  },
  {
    pattern: /technology|software|registration|network|connectivity/i,
    discoveryCategory: "GENERAL_SERVICE",
    providerCategory: "TECHNOLOGY",
  },
  {
    pattern: /logistic|freight|storage|handling/i,
    discoveryCategory: "GENERAL_SERVICE",
    providerCategory: "LOGISTICS",
  },
  {
    pattern: /accommodation|hotel|lodging/i,
    discoveryCategory: "ACCOMMODATION",
    providerCategory: "OTHER",
  },
  {
    pattern: /interpret|translation|language/i,
    discoveryCategory: "INTERPRETATION",
    providerCategory: "OTHER",
  },
  {
    pattern: /culture|experience|entertainment|performer/i,
    discoveryCategory: "CULTURAL_EXPERIENCES",
    providerCategory: "ENTERTAINMENT",
  },
];

/**
 * Keeps the approved Concept wording in the UI while translating it at the
 * Geoapify/provider boundary. Unrecognised scope remains discoverable as a
 * general service instead of silently disappearing from the planner's list.
 */
export function vendorScopeOptions(
  scopeInclusions: readonly string[],
): readonly VendorScopeOption[] {
  const seen = new Set<string>();
  return scopeInclusions.flatMap((rawLabel) => {
    const label = rawLabel.trim();
    const key = label.toLocaleLowerCase();
    if (!label || seen.has(key)) return [];
    seen.add(key);
    const rule = CATEGORY_RULES.find((candidate) =>
      candidate.pattern.test(label),
    );
    return [
      {
        label,
        discoveryCategory: rule?.discoveryCategory ?? "GENERAL_SERVICE",
        providerCategory: rule?.providerCategory ?? "OTHER",
      },
    ];
  });
}
