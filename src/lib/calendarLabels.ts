/** Translation keys for calendar headers, so every calendar follows the chosen language. */
export const MONTH_KEYS = [
  "monthJanuary", "monthFebruary", "monthMarch", "monthApril", "monthMay", "monthJune",
  "monthJuly", "monthAugust", "monthSeptember", "monthOctober", "monthNovember", "monthDecember",
] as const;

/** Monday first. */
export const WEEKDAY_SHORT_KEYS = ["monShort", "tueShort", "wedShort", "thuShort", "friShort", "satShort", "sunShort"] as const;

/** Month names are stored in sentence form ("januar"); headers start with a capital. */
export function capitalizeFirst(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}
