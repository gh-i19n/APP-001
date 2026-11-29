import type { Option } from "@eventorch/ui/types/form-field";

const COMMON_CURRENCIES = [
  "GBP",
  "USD",
  "EUR",
  "AED",
  "NGN",
  "KES",
  "SGD",
  "AUD",
  "CAD",
];
const currencyIntl = Intl as typeof Intl & {
  supportedValuesOf?: (key: "currency") => string[];
};
const names = new Intl.DisplayNames(["en"], { type: "currency" });

/** Shared ISO currency choices; common planning currencies stay easy to find. */
export const EVENT_CURRENCY_OPTIONS: readonly Option[] = [
  ...new Set([
    ...COMMON_CURRENCIES,
    ...(currencyIntl.supportedValuesOf?.("currency") ?? []),
  ]),
].map((code) => ({
  value: code,
  label: `${code} — ${names.of(code) ?? code}`,
}));
