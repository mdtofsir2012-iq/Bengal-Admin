/**
 * Dedicated Banner Image & Link Detector Utility (2011-2026)
 * Strictly for detecting, validating, extracting, and formatting banner images,
 * promotional graphics, desktop/mobile slider images, and destination link URLs from any source or database field.
 */

// Common image & video file extensions pattern
const MEDIA_EXTENSIONS_REGEX = /\.(png|jpe?g|webp|gif|svg|avif|ico|bmp|tiff|mp4|webm|ogg|mov|m4v|mkv|tgs|json)(\?.*)?$/i;

// Image & video data URL pattern
const DATA_MEDIA_REGEX = /^data:(image\/(png|jpe?g|webp|gif|svg\+xml|avif|ico|bmp)|video\/(mp4|webm|ogg|mov));base64,/i;

// Blob URL pattern
const BLOB_URL_REGEX = /^blob:(https?:\/\/[^\s]+|\/[^\s]+)/i;

/**
 * Standard industry database field names for banner images
 */
export const STANDARD_BANNER_IMAGE_FIELDS = [
  "banner",
  "banners",
  "bannerUrl",
  "banner_url",
  "bannerURL",
  "bannerImage",
  "banner_image",
  "bannerImg",
  "banner_img",
  "bannerPhoto",
  "banner_photo",
  "bannerPic",
  "banner_pic",
  "bannerPicture",
  "banner_picture",
  "desktopBanner",
  "desktop_banner",
  "desktopImage",
  "desktop_image",
  "mobileBanner",
  "mobile_banner",
  "mobileImage",
  "mobile_image",
  "image",
  "imageUrl",
  "image_url",
  "imageURL",
  "img",
  "imgUrl",
  "img_url",
  "photo",
  "photoUrl",
  "photo_url",
  "picture",
  "pictureUrl",
  "picture_url",
  "thumbnail",
  "thumbnailUrl",
  "thumbnail_url",
  "src",
  "source",
  "sourceUrl",
  "source_url",
  "media",
  "mediaUrl",
  "media_url",
  "cover",
  "coverImage",
  "cover_image",
  "asset",
  "assetUrl",
  "asset_url",
  "logo",
  "logoUrl",
  "logo_url",
  "slide",
  "slideImage",
  "slide_image",
  "hero",
  "heroImage",
  "hero_image",
];

/**
 * Standard industry database field names for banner destination/redirect links
 */
export const STANDARD_BANNER_LINK_FIELDS = [
  "link",
  "linkUrl",
  "link_url",
  "linkURL",
  "url",
  "targetUrl",
  "target_url",
  "redirectUrl",
  "redirect_url",
  "href",
  "actionUrl",
  "action_url",
  "destination",
  "destinationUrl",
  "destination_url",
  "path",
  "route",
  "target",
  "clickUrl",
  "click_url",
  "deeplink",
  "deep_link",
];

export interface BannerImageCheckResult {
  hasImageField: boolean;
  detectedField: string | null;
  imageUrl: string | null;
  message: string;
}

/**
 * Validates if the given value is a recognizable image, video, GIF, or animation URL.
 */
export function isValidImageUrl(input: unknown): boolean {
  if (!input || typeof input !== "string") return false;
  const trimmed = input.trim();
  if (trimmed.length < 5) return false;

  // Data URLs & Blob URLs
  if (DATA_MEDIA_REGEX.test(trimmed) || BLOB_URL_REGEX.test(trimmed)) return true;

  // Protocol & domain check
  if (
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/")
  ) {
    return false;
  }

  // Basic whitespace check
  if (/\s/.test(trimmed)) return false;

  // Known cloud storage & image hosting patterns
  if (
    trimmed.includes("firebasestorage.googleapis.com") ||
    trimmed.includes("cloudinary.com") ||
    trimmed.includes("imgbb.com") ||
    trimmed.includes("images.unsplash.com") ||
    trimmed.includes("imgur.com") ||
    trimmed.includes("amazonaws.com") ||
    trimmed.includes("googleusercontent.com") ||
    trimmed.includes("drive.google.com")
  ) {
    return true;
  }

  // Extension check or valid URL structure
  if (MEDIA_EXTENSIONS_REGEX.test(trimmed)) return true;

  // Allow valid http(s) URLs as image candidates
  try {
    const parsed = new URL(trimmed.startsWith("//") ? `https:${trimmed}` : trimmed, "https://localhost");
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Extracts YouTube Video ID from any YouTube URL format
 */
export function extractYouTubeId(url: string): string | null {
  if (!url || typeof url !== "string") return null;
  const clean = extractRawUrl(url);

  const shortsMatch = clean.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i);
  if (shortsMatch && shortsMatch[1]) return shortsMatch[1];

  const watchMatch = clean.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i);
  if (watchMatch && watchMatch[1]) return watchMatch[1];

  return null;
}

/**
 * Checks if URL is a YouTube video URL.
 */
export function isYouTubeUrl(url: string): boolean {
  return extractYouTubeId(url) !== null;
}

/**
 * Gets high quality YouTube thumbnail image URL from video link.
 */
export function getYouTubeThumbnail(url: string, quality: "maxres" | "hq" = "maxres"): string | null {
  const id = extractYouTubeId(url);
  if (!id) return null;
  return quality === "maxres"
    ? `https://img.youtube.com/vi/${id}/maxresdefault.jpg`
    : `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Checks if the media URL is a video format (.mp4, .webm, .ogg, .mov, etc.) or YouTube URL
 */
export function isVideoUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase().trim();
  if (lower.startsWith("data:video/")) return true;
  if (isYouTubeUrl(lower)) return true;
  return /\.(mp4|webm|ogg|mov|m4v|mkv)(\?.*)?$/i.test(lower);
}

/**
 * Checks if the media URL is an animated GIF.
 */
export function isGifUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase().trim();
  if (lower.startsWith("data:image/gif")) return true;
  return /\.gif(\?.*)?$/i.test(lower);
}

/**
 * Checks if the media URL is a Telegram TGS sticker or Lottie JSON animation.
 */
export function isTgsUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase().trim();
  return /\.(tgs|json)(\?.*)?$/i.test(lower) || lower.includes("tgs");
}

/**
 * Extracts a clean URL from wrapped redirect links, HTML entities, Markdown image tags, or HTML src attributes.
 */
export function extractRawUrl(input: string): string {
  if (!input || typeof input !== "string") return "";
  let clean = input.trim();

  // Decode HTML entities (e.g. &amp; -> &)
  clean = clean.replace(/&amp;/g, "&");

  // Remove markdown wrapping ![alt](url) or [text](url)
  const markdownMatch = clean.match(/!?\[.*?\]\((https?:\/\/[^\s)]+)\)/i);
  if (markdownMatch && markdownMatch[1]) {
    clean = markdownMatch[1];
  }

  // Remove HTML src="..." attribute
  const htmlSrcMatch = clean.match(/src=["'](https?:\/\/[^"']+)["']/i);
  if (htmlSrcMatch && htmlSrcMatch[1]) {
    clean = htmlSrcMatch[1];
  }

  // Protocol-relative URLs: //example.com/img.png -> https://example.com/img.png
  if (clean.startsWith("//")) {
    clean = `https:${clean}`;
  }

  // Extract from Google redirect: https://www.google.com/url?q=https://...
  if (clean.includes("google.com/url?") && clean.includes("q=")) {
    try {
      const urlObj = new URL(clean);
      const target = urlObj.searchParams.get("q") || urlObj.searchParams.get("url");
      if (target) clean = target;
    } catch {
      // ignore parse error
    }
  }

  // Extract from Facebook redirect: https://l.facebook.com/l.php?u=https://...
  if (clean.includes("facebook.com/l.php?") && clean.includes("u=")) {
    try {
      const urlObj = new URL(clean);
      const target = urlObj.searchParams.get("u");
      if (target) clean = target;
    } catch {
      // ignore parse error
    }
  }

  return clean;
}

/**
 * Safely formats Google / YouTube user photo URLs.
 */
export function formatGooglePhotoUrl(url: string, targetSize: number = 800): string {
  if (!url || typeof url !== "string") return "";
  const cleanUrl = extractRawUrl(url);
  if (!cleanUrl) return "";

  // Convert Google Drive view/open links to direct thumbnail/content URLs
  const gdriveMatch = cleanUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/i);
  if (gdriveMatch && gdriveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${gdriveMatch[1]}`;
  }

  // Google User Content & YouTube profile photos
  if (cleanUrl.includes("googleusercontent.com") || cleanUrl.includes("ggpht.com")) {
    if (/=[sw]\d+(-c)?/i.test(cleanUrl)) {
      return cleanUrl.replace(/=[sw]\d+(-c)?/i, `=s${targetSize}-c`);
    }
  }

  return formatImageUrl(cleanUrl, targetSize);
}

/**
 * Formats image/media URLs from popular online platforms
 */
export function formatImageUrl(url: string, targetSize: number = 800): string {
  if (!url || typeof url !== "string") return "";
  const cleanUrl = extractRawUrl(url);
  if (!cleanUrl) return "";

  if (
    cleanUrl.startsWith("data:") ||
    cleanUrl.startsWith("blob:") ||
    isVideoUrl(cleanUrl) ||
    isTgsUrl(cleanUrl) ||
    isGifUrl(cleanUrl)
  ) {
    return cleanUrl;
  }

  try {
    if (
      cleanUrl.includes("googleusercontent.com") ||
      cleanUrl.includes("ggpht.com") ||
      cleanUrl.includes("drive.google.com")
    ) {
      return formatGooglePhotoUrl(cleanUrl, targetSize);
    }

    if (cleanUrl.includes("githubusercontent.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("s", targetSize.toString());
      return urlObj.toString();
    }

    if (cleanUrl.includes("imgur.com")) {
      return cleanUrl.replace(/([a-zA-Z0-9]+)[smtbh](\.(png|jpe?g|webp|gif))$/i, "$1$2");
    }

    if (
      cleanUrl.includes("images.unsplash.com") ||
      cleanUrl.includes("cloudinary.com") ||
      cleanUrl.includes("imgix.net")
    ) {
      try {
        const urlObj = new URL(cleanUrl);
        if (urlObj.searchParams.has("w")) {
          urlObj.searchParams.set("w", targetSize.toString());
        }
        return urlObj.toString();
      } catch {
        // preserve as is
      }
    }
  } catch {
    // preserve cleanUrl on error
  }

  return cleanUrl;
}

/**
 * Checks if a given field key is a banner image field.
 */
export function isBannerImageField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();
  return STANDARD_BANNER_IMAGE_FIELDS.some(
    (field) => lowerKey === field.toLowerCase() || lowerKey.includes(field.toLowerCase())
  );
}

/**
 * Checks if a given field key is a banner link field.
 */
export function isBannerLinkField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();
  return STANDARD_BANNER_LINK_FIELDS.some(
    (field) => lowerKey === field.toLowerCase() || lowerKey.includes(field.toLowerCase())
  );
}

/**
 * Detects the first valid image, video, GIF, or animation URL string from an input or object.
 */
export function detectImageUrl(input: unknown): string | null {
  if (!input) return null;

  if (typeof input === "string") {
    const raw = extractRawUrl(input);
    if (isValidImageUrl(raw)) return raw;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      const detected = detectImageUrl(item);
      if (detected) return detected;
    }
  }

  if (typeof input === "object" && input !== null) {
    const obj = input as Record<string, unknown>;

    // 1. Check explicit standard banner image fields first
    for (const field of STANDARD_BANNER_IMAGE_FIELDS) {
      if (obj[field] !== undefined && obj[field] !== null) {
        const detected = detectImageUrl(obj[field]);
        if (detected) return detected;
      }
    }

    // 2. Scan all object keys matching banner/image keywords
    for (const key of Object.keys(obj)) {
      if (isBannerImageField(key)) {
        const detected = detectImageUrl(obj[key]);
        if (detected) return detected;
      }
    }

    // 3. Fallback: check any key value that resolves to a valid image URL
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (typeof val === "string") {
        const raw = extractRawUrl(val);
        if (isValidImageUrl(raw)) return raw;
      }
    }
  }

  return null;
}

/**
 * Finds and returns the best header or preview image URL from a banner record object.
 */
export function findHeaderBannerImage(obj: Record<string, any> | null | undefined, targetSize: number = 800): string | null {
  if (!obj || typeof obj !== "object") return null;

  // 1. Check exact key matches for standard image fields
  const keys = Object.keys(obj);
  for (const field of STANDARD_BANNER_IMAGE_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && typeof obj[matchedKey] === "string" && obj[matchedKey].trim()) {
      const raw = extractRawUrl(obj[matchedKey]);
      if (isValidImageUrl(raw)) {
        return formatImageUrl(raw, targetSize);
      }
    }
  }

  // 2. Scan keys matching image/banner/photo/picture/src regex
  const imgKey = keys.find((k) =>
    /image|banner|photo|picture|icon|logo|thumbnail|img|src|cover|slide|hero/i.test(k)
  );
  if (imgKey && typeof obj[imgKey] === "string" && obj[imgKey].trim()) {
    const raw = extractRawUrl(obj[imgKey]);
    if (isValidImageUrl(raw)) {
      return formatImageUrl(raw, targetSize);
    }
  }

  // 3. Fallback: find any value in the object that is a valid image URL
  const detected = detectImageUrl(obj);
  if (detected) {
    return formatImageUrl(detected, targetSize);
  }

  return null;
}

/**
 * Detects the banner's click/redirect link from a banner record object.
 */
export function detectBannerLink(banner: Record<string, any> | null | undefined): string | null {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check explicit link fields
  for (const field of STANDARD_BANNER_LINK_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && typeof banner[matchedKey] === "string" && banner[matchedKey].trim()) {
      return banner[matchedKey].trim();
    }
  }

  // 2. Scan keys containing link/url/href/target/destination
  const linkKey = keys.find((k) => /link|url|href|target|redirect|destination|path|route/i.test(k));
  if (linkKey && typeof banner[linkKey] === "string" && banner[linkKey].trim()) {
    return banner[linkKey].trim();
  }

  return null;
}

/**
 * Extracts a list of all banner image URLs from a banner record object.
 */
export function extractAllBannerImages(bannerData: any, targetSize: number = 800): string[] {
  if (!bannerData || typeof bannerData !== "object") return [];

  const results: string[] = [];
  const seen = new Set<string>();

  const addUrl = (urlStr: string) => {
    const formatted = formatImageUrl(urlStr, targetSize);
    if (formatted && !seen.has(formatted)) {
      seen.add(formatted);
      results.push(formatted);
    }
  };

  for (const field of STANDARD_BANNER_IMAGE_FIELDS) {
    const val = bannerData[field];
    if (val) {
      if (typeof val === "string") {
        const raw = extractRawUrl(val);
        if (isValidImageUrl(raw)) addUrl(raw);
      } else if (Array.isArray(val)) {
        for (const item of val) {
          const detected = detectImageUrl(item);
          if (detected) addUrl(detected);
        }
      }
    }
  }

  for (const key of Object.keys(bannerData)) {
    if (isBannerImageField(key)) {
      const val = bannerData[key];
      if (typeof val === "string") {
        const raw = extractRawUrl(val);
        if (isValidImageUrl(raw)) addUrl(raw);
      } else if (Array.isArray(val)) {
        for (const item of val) {
          const detected = detectImageUrl(item);
          if (detected) addUrl(detected);
        }
      }
    }
  }

  return results;
}

/**
 * Gets the primary banner image URL string.
 */
export function getBannerImageUrl(bannerData: any, targetSize: number = 800): string | null {
  if (!bannerData) return null;
  return findHeaderBannerImage(bannerData, targetSize);
}

/**
 * Checks banner database records strictly against standard industry image field names.
 */
export function checkBannerImageCapability(banner: Record<string, any>): BannerImageCheckResult {
  if (!banner) {
    return {
      hasImageField: false,
      detectedField: null,
      imageUrl: null,
      message: "Banner record is empty. Banner image feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_IMAGE_FIELDS.includes(k) ||
      STANDARD_BANNER_IMAGE_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerImageField(k)
  );

  const imgUrl = findHeaderBannerImage(banner);

  if (!foundKey && !imgUrl) {
    return {
      hasImageField: false,
      detectedField: null,
      imageUrl: null,
      message: "No banner image field or valid image URL found in banner document.",
    };
  }

  return {
    hasImageField: true,
    detectedField: foundKey || "image",
    imageUrl: imgUrl,
    message: `Banner image field '${foundKey || "image"}' found.`,
  };
}
