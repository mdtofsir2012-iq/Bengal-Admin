/**
 * Dedicated Product Screenshot & Preview Image Detector Utility (2011-2026)
 * Strictly for detecting, validating, extracting, and formatting product screenshots,
 * preview images, mockups, gallery photos, and UI preview links.
 * Non-overlapping with primary product icons or download links.
 */

import { isValidImageUrl, formatImageUrl, extractRawUrl, isVideoUrl, isGifUrl } from "./UrlDetector";

export const STANDARD_SCREENSHOT_FIELD_NAMES = [
  "screenshot",
  "screenshots",
  "screenshotUrl",
  "screenshot_url",
  "screenshotURL",
  "screenshot_urls",
  "screenshotUris",
  "screenshotUri",
  "preview",
  "previews",
  "previewUrl",
  "preview_url",
  "previewURL",
  "previewImage",
  "preview_image",
  "previewImg",
  "preview_img",
  "mockup",
  "mockups",
  "mockupUrl",
  "mockup_url",
  "mockupImage",
  "mockup_image",
  "gallery",
  "galleryUrl",
  "gallery_url",
  "galleryImages",
  "gallery_images",
  "images",
  "imageGallery",
  "image_gallery",
  "demo",
  "demoUrl",
  "demo_url",
  "demoImage",
  "demo_image",
  "walkthrough",
  "walkthroughUrl",
  "walkthrough_url",
  "displayImage",
  "display_image",
  "banner",
  "bannerUrl",
  "banner_url",
  "slide",
  "slides",
  "slideUrl",
  "slide_url",
  "slider",
  "portfolio",
  "portfolioUrl",
  "portfolio_url",
];

/**
 * Checks if a given field name is a screenshot or preview image field.
 */
export function isScreenshotField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();
  return STANDARD_SCREENSHOT_FIELD_NAMES.some(
    (field) => lowerKey === field.toLowerCase() || lowerKey.includes(field.toLowerCase())
  );
}

/**
 * Detects the first valid screenshot or preview image URL from a product object or input.
 */
export function detectScreenshotUrl(input: unknown): string | null {
  if (!input) return null;

  if (typeof input === "string") {
    const raw = extractRawUrl(input);
    if (isValidImageUrl(raw)) return raw;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      const detected = detectScreenshotUrl(item);
      if (detected) return detected;
    }
  }

  if (typeof input === "object" && input !== null) {
    const obj = input as Record<string, unknown>;

    // 1. Check explicit screenshot/preview fields first
    for (const key of Object.keys(obj)) {
      if (isScreenshotField(key)) {
        const val = obj[key];
        if (typeof val === "string") {
          const raw = extractRawUrl(val);
          if (isValidImageUrl(raw)) return raw;
        } else if (Array.isArray(val) && val.length > 0) {
          for (const entry of val) {
            const detected = detectScreenshotUrl(entry);
            if (detected) return detected;
          }
        }
      }
    }

    // 2. Check standard screenshot field names explicitly
    for (const field of STANDARD_SCREENSHOT_FIELD_NAMES) {
      if (obj[field]) {
        const detected = detectScreenshotUrl(obj[field]);
        if (detected) return detected;
      }
    }
  }

  return null;
}

/**
 * Extracts a list of all product screenshots or preview images from a product object.
 */
export function extractAllScreenshots(productData: any, targetSize: number = 800): string[] {
  if (!productData || typeof productData !== "object") return [];

  const results: string[] = [];
  const seen = new Set<string>();

  const addUrl = (urlStr: string) => {
    const formatted = formatImageUrl(urlStr, targetSize);
    if (formatted && !seen.has(formatted)) {
      seen.add(formatted);
      results.push(formatted);
    }
  };

  // 1. Check explicit screenshot fields
  for (const field of STANDARD_SCREENSHOT_FIELD_NAMES) {
    const val = productData[field];
    if (val) {
      if (typeof val === "string") {
        const raw = extractRawUrl(val);
        if (isValidImageUrl(raw)) {
          addUrl(raw);
        }
      } else if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === "string") {
            const raw = extractRawUrl(item);
            if (isValidImageUrl(raw)) {
              addUrl(raw);
            }
          } else if (typeof item === "object" && item !== null) {
            const subDetected = detectScreenshotUrl(item);
            if (subDetected) addUrl(subDetected);
          }
        }
      }
    }
  }

  // 2. Scan all object keys for screenshot/preview keywords or gallery arrays
  for (const key of Object.keys(productData)) {
    if (isScreenshotField(key)) {
      const val = productData[key];
      if (typeof val === "string") {
        const raw = extractRawUrl(val);
        if (isValidImageUrl(raw)) addUrl(raw);
      } else if (Array.isArray(val)) {
        for (const item of val) {
          const detected = detectScreenshotUrl(item);
          if (detected) addUrl(detected);
        }
      }
    }
  }

  return results;
}

/**
 * Gets the primary product screenshot or preview image URL.
 */
export function getProductScreenshotUrl(productData: any, targetSize: number = 800): string | null {
  if (!productData) return null;
  const detected = detectScreenshotUrl(productData);
  if (detected) {
    return formatImageUrl(detected, targetSize);
  }
  const all = extractAllScreenshots(productData, targetSize);
  return all.length > 0 ? all[0] : null;
}
