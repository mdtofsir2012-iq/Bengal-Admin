/**
 * Dedicated Banner Description & Subtitle Detector Utility
 * Specifically detects description, subtitle, summary, caption, and details fields in banner records.
 */

import { detectImageUrl } from "./UrlDetector";
import { isBannerLinkField } from "./bannerLinkDetector";
import { isBannerImageField } from "./UrlDetector";

export const STANDARD_BANNER_DESCRIPTION_FIELDS = [
  "description",
  "desc",
  "bannerDescription",
  "banner_description",
  "bannerDesc",
  "banner_desc",
  "subtitle",
  "sub_title",
  "subTitle",
  "summary",
  "details",
  "subheading",
  "subHeading",
  "sub_heading",
  "caption",
  "info",
  "body",
  "content",
];

export interface BannerDescriptionCheckResult {
  hasDescriptionField: boolean;
  detectedField: string | null;
  descriptionText: string | null;
  message: string;
}

/**
 * Checks if a given field key is specifically a banner description or subtitle field.
 */
export function isBannerDescriptionField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();

  // Exclude keys that are image, link, title, status or priority fields
  if (
    isBannerImageField(lowerKey) ||
    isBannerLinkField(lowerKey) ||
    /^(id|_id|name|title|heading|label|priority|status|active|enabled|order|sort|created|updated|date|time)/i.test(lowerKey)
  ) {
    return false;
  }

  // 1. Exact match or substring match against standard description fields
  if (
    STANDARD_BANNER_DESCRIPTION_FIELDS.some(
      (f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase())
    )
  ) {
    return true;
  }

  // 2. Keyword heuristic match
  return /description|desc|subtitle|summary|details|subheading|caption/i.test(lowerKey);
}

/**
 * Extracts and detects the primary description text from a banner record.
 * Returns null if no description field exists or if the description is empty.
 */
export function detectBannerDescription(
  banner: Record<string, any> | null | undefined
): string | null {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check exact matches for standard description fields first
  for (const field of STANDARD_BANNER_DESCRIPTION_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && typeof banner[matchedKey] === "string" && banner[matchedKey].trim() !== "") {
      const val = banner[matchedKey].trim();
      if (!detectImageUrl(val) && !isBannerLinkField(matchedKey, val)) {
        return val;
      }
    }
  }

  // 2. Scan keys matching description keywords
  for (const key of keys) {
    if (isBannerDescriptionField(key) && typeof banner[key] === "string" && banner[key].trim() !== "") {
      const val = banner[key].trim();
      if (!detectImageUrl(val) && !isBannerLinkField(key, val)) {
        return val;
      }
    }
  }

  return null;
}

/**
 * Checks banner database records for description field capability.
 */
export function checkBannerDescriptionCapability(
  banner: Record<string, any>
): BannerDescriptionCheckResult {
  if (!banner) {
    return {
      hasDescriptionField: false,
      detectedField: null,
      descriptionText: null,
      message: "Banner record is empty. Description feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_DESCRIPTION_FIELDS.includes(k) ||
      STANDARD_BANNER_DESCRIPTION_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerDescriptionField(k)
  );

  const descriptionText = detectBannerDescription(banner);

  if (!foundKey && !descriptionText) {
    return {
      hasDescriptionField: false,
      detectedField: null,
      descriptionText: null,
      message: "No description field found in banner document.",
    };
  }

  return {
    hasDescriptionField: true,
    detectedField: foundKey || "description",
    descriptionText: descriptionText,
    message: `Banner description field '${foundKey || "description"}' found.`,
  };
}
