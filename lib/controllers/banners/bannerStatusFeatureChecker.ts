/**
 * Banner Status Feature Checker Utility
 * Checks banner database records strictly against standard industry active/inactive exclusive field names.
 */

export const STANDARD_BANNER_STATUS_FIELDS = [
  "isActive",
  "active",
  "is_active",
  "bannerActive",
  "banner_active",
  "isBannerActive",
  "is_banner_active",
  "bannerStatus",
  "banner_status",
];

export interface BannerStatusCheckResult {
  hasStatusField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkBannerStatusCapability(banner: Record<string, any>): BannerStatusCheckResult {
  if (!banner) {
    return {
      hasStatusField: false,
      detectedField: null,
      message: "Banner record is empty. Status toggle feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_STATUS_FIELDS.includes(k) ||
      STANDARD_BANNER_STATUS_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (!foundKey) {
    return {
      hasStatusField: false,
      detectedField: null,
      message: "No exclusive active/inactive field found in banner document. Please add a field like 'isActive' to your database.",
    };
  }

  return {
    hasStatusField: true,
    detectedField: foundKey,
    message: `Active/inactive status field '${foundKey}' found.`,
  };
}
