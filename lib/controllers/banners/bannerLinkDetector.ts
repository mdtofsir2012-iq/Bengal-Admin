/**
 * Dedicated Banner Link & Destination URL Detector Utility (2011-2026)
 * Specifically handles banner target URLs, click-through links, deep links,
 * redirect paths, CTA (Call to Action) buttons, and external landing page URLs.
 */

export const STANDARD_BANNER_LINK_FIELDS = [
  "link",
  "linkUrl",
  "link_url",
  "linkURL",
  "url",
  "targetUrl",
  "target_url",
  "targetURL",
  "redirectUrl",
  "redirect_url",
  "redirectURL",
  "href",
  "actionUrl",
  "action_url",
  "actionURL",
  "destination",
  "destinationUrl",
  "destination_url",
  "destinationURL",
  "path",
  "route",
  "target",
  "clickUrl",
  "click_url",
  "deeplink",
  "deep_link",
  "bannerLink",
  "banner_link",
  "bannerUrl",
  "banner_url",
  "buttonLink",
  "button_link",
  "buttonUrl",
  "button_url",
  "ctaUrl",
  "cta_url",
  "ctaLink",
  "cta_link",
  "landingPage",
  "landing_page",
  "landingUrl",
  "landing_url",
  "externalUrl",
  "external_url",
  "externalLink",
  "external_link",
  "pageUrl",
  "page_url",
  "navigationUrl",
  "navigation_url",
  "webUrl",
  "web_url",
];

export interface BannerLinkCheckResult {
  hasLinkField: boolean;
  detectedField: string | null;
  linkUrl: string | null;
  message: string;
}

/**
 * Checks if a given field name or sample value is a banner link field.
 */
export function isBannerLinkField(key: string, sampleValue?: any): boolean {
  if (!key && !sampleValue) return false;

  const lowerKey = key ? key.trim().toLowerCase() : "";

  // Exclude link metadata fields (category, trigger mode, button text)
  if (
    lowerKey.includes("category") ||
    lowerKey.includes("triggertype") ||
    lowerKey.includes("trigger_type") ||
    lowerKey.includes("buttontext") ||
    lowerKey.includes("button_text")
  ) {
    return false;
  }

  // 1. Check against standard banner link field names or substrings
  if (lowerKey) {
    if (STANDARD_BANNER_LINK_FIELDS.some((f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase()))) {
      return true;
    }
  }

  // 2. Check sample value heuristics (if provided and is string URL)
  if (sampleValue && typeof sampleValue === "string") {
    const valLower = sampleValue.trim().toLowerCase();
    if (
      valLower.startsWith("http://") ||
      valLower.startsWith("https://") ||
      valLower.startsWith("/") ||
      valLower.startsWith("app://") ||
      valLower.startsWith("intent://")
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts and detects the primary banner click/destination link URL from a banner record.
 */
export function detectBannerLink(banner: Record<string, any> | null | undefined): string | null {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check exact matches for standard link fields first
  for (const field of STANDARD_BANNER_LINK_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && typeof banner[matchedKey] === "string" && banner[matchedKey].trim() !== "") {
      const val = banner[matchedKey].trim();
      if (
        val.startsWith("http://") ||
        val.startsWith("https://") ||
        val.startsWith("/") ||
        val.startsWith("app://") ||
        val.startsWith("intent://")
      ) {
        return val;
      }
    }
  }

  // 2. Scan keys containing link/url/href/target/destination/redirect/route
  const linkKey = keys.find((k) => /link|url|href|target|redirect|destination|path|route|cta|landing/i.test(k));
  if (linkKey && typeof banner[linkKey] === "string" && banner[linkKey].trim() !== "") {
    const val = banner[linkKey].trim();
    if (
      val.startsWith("http://") ||
      val.startsWith("https://") ||
      val.startsWith("/") ||
      val.startsWith("app://") ||
      val.startsWith("intent://")
    ) {
      return val;
    }
  }

  // 3. Fallback: check any string value in the object that starts with http(s):// or /
  for (const key of keys) {
    const val = banner[key];
    if (typeof val === "string" && val.trim() !== "") {
      const cleanVal = val.trim();
      if (
        cleanVal.startsWith("http://") ||
        cleanVal.startsWith("https://") ||
        cleanVal.startsWith("app://") ||
        cleanVal.startsWith("intent://")
      ) {
        // Exclude image data URLs or image extension files
        if (!cleanVal.startsWith("data:image/") && !/\.(png|jpe?g|webp|gif|svg|avif)($|\?)/i.test(cleanVal)) {
          return cleanVal;
        }
      }
    }
  }

  return null;
}

/**
 * Checks banner database records strictly against standard industry link field names.
 */
export function checkBannerLinkCapability(banner: Record<string, any>): BannerLinkCheckResult {
  if (!banner) {
    return {
      hasLinkField: false,
      detectedField: null,
      linkUrl: null,
      message: "Banner record is empty. Link feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_LINK_FIELDS.includes(k) ||
      STANDARD_BANNER_LINK_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerLinkField(k)
  );

  const linkUrl = detectBannerLink(banner);

  if (!foundKey && !linkUrl) {
    return {
      hasLinkField: false,
      detectedField: null,
      linkUrl: null,
      message: "No target link field or valid destination URL found in banner document.",
    };
  }

  return {
    hasLinkField: true,
    detectedField: foundKey || "link",
    linkUrl: linkUrl,
    message: `Banner target link field '${foundKey || "link"}' found.`,
  };
}

/**
 * Extracts a list of all banner target/destination URLs from a banner record.
 */
export function extractAllBannerLinks(bannerData: any): string[] {
  if (!bannerData || typeof bannerData !== "object") return [];

  const results: string[] = [];
  const seen = new Set<string>();

  const addUrl = (urlStr: string) => {
    const clean = urlStr.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      results.push(clean);
    }
  };

  for (const field of STANDARD_BANNER_LINK_FIELDS) {
    const val = bannerData[field];
    if (val && typeof val === "string") {
      addUrl(val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === "string") addUrl(item);
      }
    }
  }

  for (const key of Object.keys(bannerData)) {
    if (isBannerLinkField(key)) {
      const val = bannerData[key];
      if (typeof val === "string") {
        addUrl(val);
      }
    }
  }

  return results;
}

/**
 * Gets the primary banner target link URL.
 */
export function getBannerTargetLink(bannerData: any): string | null {
  if (!bannerData) return null;
  return detectBannerLink(bannerData);
}
