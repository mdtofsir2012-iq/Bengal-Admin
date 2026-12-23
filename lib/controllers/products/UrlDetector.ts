/**
 * Utility functions for detecting, validating, extracting, and formatting
 * online image, video, GIF, and animated media (TGS/Lottie) URLs from any source, format, or platform.
 */

// Common image & video file extensions pattern
const MEDIA_EXTENSIONS_REGEX = /\.(png|jpe?g|webp|gif|svg|avif|ico|bmp|tiff|mp4|webm|ogg|mov|m4v|mkv|tgs|json)(\?.*)?$/i;

// Image & video data URL pattern
const DATA_MEDIA_REGEX = /^data:(image\/(png|jpe?g|webp|gif|svg\+xml|avif|ico|bmp)|video\/(mp4|webm|ogg|mov));base64,/i;

// Blob URL pattern
const BLOB_URL_REGEX = /^blob:(https?:\/\/[^\s]+|\/[^\s]+)/i;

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

  return true;
}

/**
 * Extracts YouTube Video ID from any YouTube URL format:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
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
  if (!url) return false;
  const lower = url.toLowerCase().trim();
  if (lower.startsWith("data:video/")) return true;
  if (isYouTubeUrl(lower)) return true;
  return /\.(mp4|webm|ogg|mov|m4v|mkv)(\?.*)?$/i.test(lower);
}

/**
 * Checks if the media URL is an animated GIF.
 */
export function isGifUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase().trim();
  if (lower.startsWith("data:image/gif")) return true;
  return /\.gif(\?.*)?$/i.test(lower);
}

/**
 * Checks if the media URL is a Telegram TGS sticker or Lottie JSON animation.
 */
export function isTgsUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase().trim();
  return /\.(tgs|json)(\?.*)?$/i.test(lower) || lower.includes("tgs");
}

/**
 * Extracts a clean URL from wrapped redirect links, HTML entities, Markdown image tags, or HTML src attributes.
 */
export function extractRawUrl(input: string): string {
  if (!input) return "";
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
export function formatGooglePhotoUrl(url: string, targetSize: number = 400): string {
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
 * Formats image/media URLs from popular online platforms (Google, GitHub, Gravatar, Twitter, Discord, Imgur, etc.)
 */
export function formatImageUrl(url: string, targetSize: number = 400): string {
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
    // 1. Google / YouTube avatars
    if (
      cleanUrl.includes("googleusercontent.com") ||
      cleanUrl.includes("ggpht.com") ||
      cleanUrl.includes("drive.google.com")
    ) {
      return formatGooglePhotoUrl(cleanUrl, targetSize);
    }

    // 2. GitHub avatars (avatars.githubusercontent.com)
    if (cleanUrl.includes("githubusercontent.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("s", targetSize.toString());
      return urlObj.toString();
    }

    // 3. Gravatar (gravatar.com/avatar/...)
    if (cleanUrl.includes("gravatar.com/avatar")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("s", targetSize.toString());
      if (!urlObj.searchParams.has("d")) {
        urlObj.searchParams.set("d", "mp");
      }
      return urlObj.toString();
    }

    // 4. Twitter / X profile images (pbs.twimg.com)
    if (cleanUrl.includes("twimg.com")) {
      return cleanUrl.replace(/_(normal|mini|bigger)(\.[a-z]+)$/i, `_${targetSize}x${targetSize}$2`);
    }

    // 5. Discord avatars (cdn.discordapp.com)
    if (cleanUrl.includes("cdn.discordapp.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("size", targetSize.toString());
      return urlObj.toString();
    }

    // 6. Imgur direct links (i.imgur.com)
    if (cleanUrl.includes("i.imgur.com")) {
      return cleanUrl.replace(/([a-zA-Z0-9]+)[smtbh](\.(png|jpe?g|webp|gif))$/i, "$1$2");
    }

    // 7. Pinterest images & avatars (i.pinimg.com)
    if (cleanUrl.includes("pinimg.com")) {
      if (targetSize >= 1000) {
        return cleanUrl.replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/originals/");
      }
      if (targetSize >= 600) {
        return cleanUrl.replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/736x/");
      }
      return cleanUrl;
    }

    // 8. Generic Unsplash / Cloudinary / Imgix dynamic URL optimizations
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
 * Detects the first valid image, video, GIF, or animation URL string from an input or candidate object/array.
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
    const keysToTry = [
      // 2011-2026 STRICT product icon and item image fields ONLY
      "productImage",
      "productimage",
      "product_image",
      "productImageUrl",
      "product_image_url",
      "productIcon",
      "producticon",
      "product_icon",
      "productIconUrl",
      "product_icon_url",
      "productThumb",
      "productthumb",
      "product_thumb",
      "productThumbUrl",
      "product_thumb_url",
      "productThumbnail",
      "productthumbnail",
      "product_thumbnail",
      "productThumbnailUrl",
      "product_thumbnail_url",
      "productPicture",
      "productpicture",
      "product_picture",
      "productPictureUrl",
      "product_picture_url",
      "productPhoto",
      "productphoto",
      "product_photo",
      "productPhotoUrl",
      "product_photo_url",
      "productImg",
      "productimg",
      "product_img",
      "productImgUrl",
      "product_img_url",
      "itemImage",
      "itemimage",
      "item_image",
      "itemImageUrl",
      "item_image_url",
      "itemIcon",
      "itemicon",
      "item_icon",
      "itemIconUrl",
      "item_icon_url",
      "itemThumb",
      "itemthumb",
      "item_thumb",
      "itemThumbUrl",
      "item_thumb_url",
      "itemThumbnail",
      "itemthumbnail",
      "item_thumbnail",
      "itemThumbnailUrl",
      "item_thumbnail_url",
      "itemPhoto",
      "itemphoto",
      "item_photo",
      "itemPhotoUrl",
      "item_photo_url",
      "itemPicture",
      "itempicture",
      "item_picture",
      "itemPictureUrl",
      "item_picture_url",
      "itemImg",
      "itemimg",
      "item_img",
      "itemImgUrl",
      "item_img_url",
      "goodsImage",
      "goodsimage",
      "goods_image",
      "goodsImageUrl",
      "goods_image_url",
      "goodsIcon",
      "goodsicon",
      "goods_icon",
      "goodsIconUrl",
      "goods_icon_url",
      "goodsThumb",
      "goodsthumb",
      "goods_thumb",
      "goodsThumbUrl",
      "goods_thumb_url",
      "goodsThumbnail",
      "goodsthumbnail",
      "goods_thumbnail",
      "goodsThumbnailUrl",
      "goods_thumbnail_url",
      "goodsPhoto",
      "goodsphoto",
      "goods_photo",
      "goodsPhotoUrl",
      "goods_photo_url",
      "goodsImg",
      "goodsimg",
      "goods_img",
      "goodsImgUrl",
      "goods_img_url",
      "image",
      "imageurl",
      "imageUrl",
      "image_url",
      "image_url_https",
      "icon",
      "iconurl",
      "iconUrl",
      "icon_url",
      "thumbnail",
      "thumbnailurl",
      "thumbnailUrl",
      "thumbnail_url",
      "thumb",
      "thumburl",
      "thumbUrl",
      "thumb_url",
      "picture",
      "pictureurl",
      "pictureUrl",
      "picture_url",
      "photo",
      "photourl",
      "photoUrl",
      "photo_url",
      "photoURL",
      "img",
      "imgurl",
      "imgUrl",
      "img_url",
      "media",
      "mediaurl",
      "mediaUrl",
      "media_url",
      "logo",
      "logourl",
      "logoUrl",
      "logo_url",
    ];
    for (const key of keysToTry) {
      if (typeof obj[key] === "string") {
        const detected = detectImageUrl(obj[key]);
        if (detected) return detected;
      }
    }
  }

  return null;
}

/**
 * Selects the best media URL from a list of candidate links/objects.
 */
export function getBestProfileImage(
  candidates: unknown[],
  targetSize: number = 400
): string {
  for (const candidate of candidates) {
    const detected = detectImageUrl(candidate);
    if (detected) {
      return formatImageUrl(detected, targetSize);
    }
  }
  return "";
}

/**
 * Identifies the platform domain/provider of a media URL.
 */
export function getImageSourcePlatform(url: string): string {
  if (!url) return "Unknown";
  if (url.startsWith("data:")) return "Base64 Media";
  if (url.startsWith("blob:")) return "Blob Media";

  const lower = url.toLowerCase();
  if (lower.includes("google") || lower.includes("ggpht")) return "Google";
  if (lower.includes("github")) return "GitHub";
  if (lower.includes("facebook") || lower.includes("fbcdn") || lower.includes("fbsbx")) return "Facebook";
  if (lower.includes("instagram")) return "Instagram";
  if (lower.includes("twimg") || lower.includes("twitter")) return "Twitter/X";
  if (lower.includes("discord")) return "Discord";
  if (lower.includes("gravatar")) return "Gravatar";
  if (lower.includes("imgur")) return "Imgur";
  if (lower.includes("pinterest") || lower.includes("pinimg") || lower.includes("pin.it")) return "Pinterest";
  if (lower.includes("unsplash")) return "Unsplash";
  if (lower.includes("linkedin") || lower.includes("licdn")) return "LinkedIn";
  if (lower.includes("telegram") || lower.includes("telesco")) return "Telegram";

  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "");
    return hostname || "Web Link";
  } catch {
    return "Online Media";
  }
}

/**
 * Returns comprehensive metadata and status for a given media link input.
 */
export function getImageTypeInfo(url: string, targetSize: number = 400) {
  const detected = detectImageUrl(url);
  const isValid = !!detected;
  const rawUrl = detected || url || "";
  const formattedUrl = isValid ? formatImageUrl(rawUrl, targetSize) : "";
  const platform = getImageSourcePlatform(rawUrl);

  return {
    isValid,
    rawUrl,
    formattedUrl,
    platform,
    isVideo: isVideoUrl(rawUrl),
    isGif: isGifUrl(rawUrl),
    isTgs: isTgsUrl(rawUrl),
    isBase64: rawUrl.startsWith("data:"),
    isBlob: rawUrl.startsWith("blob:"),
    isVector: rawUrl.endsWith(".svg") || rawUrl.includes("data:image/svg+xml"),
  };
}

/**
 * Checks if a URL is a Pinterest Pin page link or a pin.it short link.
 */
export function isPinterestPinPageUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase().trim();
  if (lower.includes("i.pinimg.com") || lower.includes("s-media-cache-ak0.pinimg.com")) return false;
  return (
    lower.includes("pinterest.com/pin/") ||
    lower.includes("pin.it/") ||
    (lower.includes("pinterest.") && lower.includes("/pin/"))
  );
}

/**
 * Resolves Pinterest pin page links (e.g. pin.it/3BjrGgXNV or pinterest.com/pin/123456789)
 * into direct i.pinimg.com CDN image URLs.
 */
export async function resolvePinterestPinUrl(url: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (!url || typeof url !== "string") return null;
  const clean = extractRawUrl(url);

  // If it's already a direct i.pinimg.com image URL
  if (clean.includes("i.pinimg.com")) {
    return clean;
  }

  if (!isPinterestPinPageUrl(clean)) {
    return null;
  }

  const fetchOpts: RequestInit = typeof window !== "undefined" ? { referrerPolicy: "no-referrer" } : {};

  // 1. Try Pin ID extraction for direct Pinterest oEmbed endpoint
  const pinIdMatch = clean.match(/\/pin\/(\d+)/i);
  const targetUrl = pinIdMatch ? `https://www.pinterest.com/pin/${pinIdMatch[1]}/` : clean;

  // 2. Try Pinterest oEmbed API
  try {
    const oembedUrl = `https://www.pinterest.com/oembed.json?url=${encodeURIComponent(targetUrl)}`;
    const response = await fetch(oembedUrl, fetchOpts);
    if (response.ok) {
      const data = await response.json();
      const imageUrl = data?.url || data?.thumbnail_url;
      if (imageUrl && typeof imageUrl === "string" && imageUrl.includes("pinimg.com")) {
        return imageUrl.replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/originals/");
      }
    }
  } catch {
    // ignore
  }

  // 3. Try fetching HTML via a public CORS proxy (allorigins) to parse og:image
  try {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(clean)}`;
    const response = await fetch(proxyUrl, fetchOpts);
    if (response.ok) {
      const html = await response.text();
      const ogMatch =
        html.match(/<meta\s+property=["']og:image["']\s+content=["'](https?:\/\/[^"']+)["']/i) ||
        html.match(/<meta\s+content=["'](https?:\/\/[^"']+)["']\s+property=["']og:image["']/i) ||
        html.match(/(https:\/\/i\.pinimg\.com\/(?:originals|[a-z0-9]+)\/[^"'\s\>]+)/i);

      if (ogMatch && ogMatch[1]) {
        return ogMatch[1].replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/originals/");
      }
    }
  } catch {
    // ignore
  }

  // 4. Fallback CORS Proxy 2
  try {
    const proxyUrl2 = `https://corsproxy.io/?${encodeURIComponent(clean)}`;
    const response = await fetch(proxyUrl2, fetchOpts);
    if (response.ok) {
      const html = await response.text();
      const match = html.match(/(https:\/\/i\.pinimg\.com\/(?:originals|[0-9a-z]+)\/[^"'\s\>]+)/i);
      if (match && match[1]) {
        return match[1].replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/originals/");
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Dedicated database product image detector using UrlDetector utilities.
 */
export function getProductImageUrl(p: Record<string, any> | null | undefined): string | undefined {
  if (!p) return undefined;
  const detected = detectImageUrl(p);
  if (detected) {
    return formatImageUrl(detected, 400);
  }
  return (
    (p.productImage as string) ||
    (p.productIcon as string) ||
    (p.itemImage as string) ||
    (p.image as string) ||
    (p.imageUrl as string) ||
    (p.icon as string) ||
    (p.thumbnail as string) ||
    (p.thumb as string) ||
    (p.picture as string) ||
    (p.photo as string) ||
    (p.img as string) ||
    undefined
  );
}

export function getAvatarUrl(u: Record<string, any> | null | undefined): string | undefined {
  return getProductImageUrl(u);
}
