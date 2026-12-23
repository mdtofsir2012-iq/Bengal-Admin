/**
 * Dedicated Banner Category & Type Detector Utility
 * Specifically detects category, type, group, genre, and tag fields in banner records.
 */

import { detectImageUrl } from "./UrlDetector";
import { isBannerLinkField } from "./bannerLinkDetector";
import { isBannerImageField } from "./UrlDetector";

export const STANDARD_BANNER_CATEGORY_FIELDS = [
  "category",
  "categories",
  "cat",
  "bannerCategory",
  "banner_category",
  "type",
  "bannerType",
  "banner_type",
  "group",
  "genre",
  "tag",
  "tags",
  "segment",
];

export interface BannerCategoryCheckResult {
  hasCategoryField: boolean;
  detectedField: string | null;
  categoryText: string | null;
  message: string;
}

/**
 * Checks if a given field key is specifically a banner category or type field.
 */
export function isBannerCategoryField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();

  // Exclude image, link, name, description, status or priority fields
  if (
    isBannerImageField(lowerKey) ||
    isBannerLinkField(lowerKey) ||
    /^(id|_id|name|title|heading|label|description|desc|subtitle|summary|details|priority|status|active|enabled|order|sort|created|updated|date|time)/i.test(lowerKey)
  ) {
    return false;
  }

  // 1. Exact match or substring match against standard category fields
  if (
    STANDARD_BANNER_CATEGORY_FIELDS.some(
      (f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase())
    )
  ) {
    return true;
  }

  // 2. Keyword heuristic match
  return /category|cat|type|group|genre|tag|segment/i.test(lowerKey);
}

/**
 * Extracts and detects the primary banner category or type from a banner record.
 * Returns null if no category field exists or if it is empty.
 */
export function detectBannerCategory(
  banner: Record<string, any> | null | undefined
): string | null {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check exact matches for standard category fields first
  for (const field of STANDARD_BANNER_CATEGORY_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && banner[matchedKey] !== undefined && banner[matchedKey] !== null) {
      const val = banner[matchedKey];
      if (typeof val === "string" && val.trim() !== "") {
        const clean = val.trim();
        if (!detectImageUrl(clean) && !isBannerLinkField(matchedKey, clean)) {
          return clean;
        }
      } else if (Array.isArray(val) && val.length > 0) {
        return String(val[0]);
      }
    }
  }

  // 2. Scan keys matching category keywords
  for (const key of keys) {
    if (isBannerCategoryField(key) && banner[key] !== undefined && banner[key] !== null) {
      const val = banner[key];
      if (typeof val === "string" && val.trim() !== "") {
        const clean = val.trim();
        if (!detectImageUrl(clean) && !isBannerLinkField(key, clean)) {
          return clean;
        }
      } else if (Array.isArray(val) && val.length > 0) {
        return String(val[0]);
      }
    }
  }

  return null;
}

/**
 * Checks banner database records for category field capability.
 */
export function checkBannerCategoryCapability(
  banner: Record<string, any>
): BannerCategoryCheckResult {
  if (!banner) {
    return {
      hasCategoryField: false,
      detectedField: null,
      categoryText: null,
      message: "Banner record is empty. Category feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_CATEGORY_FIELDS.includes(k) ||
      STANDARD_BANNER_CATEGORY_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerCategoryField(k)
  );

  const categoryText = detectBannerCategory(banner);

  if (!foundKey && !categoryText) {
    return {
      hasCategoryField: false,
      detectedField: null,
      categoryText: null,
      message: "No category or type field found in banner document.",
    };
  }

  return {
    hasCategoryField: true,
    detectedField: foundKey || "category",
    categoryText: categoryText,
    message: `Banner category field '${foundKey || "category"}' found.`,
  };
}
