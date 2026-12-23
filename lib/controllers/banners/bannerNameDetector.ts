/**
 * Dedicated Banner Name & Title Detector Utility
 * Specifically detects name, title, heading, and label fields in banner records.
 */

import { detectImageUrl } from "./UrlDetector";
import { isBannerLinkField } from "./bannerLinkDetector";
import { isBannerImageField } from "./UrlDetector";

export const STANDARD_BANNER_NAME_FIELDS = [
  "name",
  "title",
  "bannerName",
  "banner_name",
  "bannerTitle",
  "banner_title",
  "heading",
  "label",
  "subject",
  "header",
];

export interface BannerNameCheckResult {
  hasNameField: boolean;
  detectedField: string | null;
  nameText: string | null;
  message: string;
}

/**
 * Checks if a given field key is specifically a banner name or title field.
 */
export function isBannerNameField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();

  // Exclude keys that are image, link, description, status or priority fields
  if (
    isBannerImageField(lowerKey) ||
    isBannerLinkField(lowerKey) ||
    /^(id|_id|description|desc|subtitle|summary|details|subheading|priority|status|active|enabled|order|sort|created|updated|date|time)/i.test(lowerKey)
  ) {
    return false;
  }

  // 1. Exact match or substring match against standard name/title fields
  if (
    STANDARD_BANNER_NAME_FIELDS.some(
      (f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase())
    )
  ) {
    return true;
  }

  // 2. Keyword heuristic match
  return /name|title|heading|label|header/i.test(lowerKey);
}

/**
 * Extracts and detects the primary banner name or title from a banner record.
 * Returns null if no name/title field exists or if it is empty.
 */
export function detectBannerName(
  banner: Record<string, any> | null | undefined
): string | null {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check exact matches for standard name/title fields first
  for (const field of STANDARD_BANNER_NAME_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && typeof banner[matchedKey] === "string" && banner[matchedKey].trim() !== "") {
      const val = banner[matchedKey].trim();
      if (!detectImageUrl(val) && !isBannerLinkField(matchedKey, val)) {
        return val;
      }
    }
  }

  // 2. Scan keys matching name/title keywords
  for (const key of keys) {
    if (isBannerNameField(key) && typeof banner[key] === "string" && banner[key].trim() !== "") {
      const val = banner[key].trim();
      if (!detectImageUrl(val) && !isBannerLinkField(key, val)) {
        return val;
      }
    }
  }

  return null;
}

/**
 * Checks banner database records for name/title field capability.
 */
export function checkBannerNameCapability(
  banner: Record<string, any>
): BannerNameCheckResult {
  if (!banner) {
    return {
      hasNameField: false,
      detectedField: null,
      nameText: null,
      message: "Banner record is empty. Name feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_NAME_FIELDS.includes(k) ||
      STANDARD_BANNER_NAME_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerNameField(k)
  );

  const nameText = detectBannerName(banner);

  if (!foundKey && !nameText) {
    return {
      hasNameField: false,
      detectedField: null,
      nameText: null,
      message: "No banner name or title field found in banner document.",
    };
  }

  return {
    hasNameField: true,
    detectedField: foundKey || "name",
    nameText: nameText,
    message: `Banner name field '${foundKey || "name"}' found.`,
  };
}
