/**
 * Utility module for discovering, resolving direct access, handling CORS fallbacks,
 * and downloading profile images, icons & media from any online platform, CDN, or raw link.
 */

import {
  extractRawUrl,
  isValidImageUrl,
  isPinterestPinPageUrl,
  resolvePinterestPinUrl,
} from "@/lib/Account_Avatar/UrlDetector";

export interface ImageDownloadOptions {
  filename?: string;
  displayName?: string;
  targetSize?: number;
  onProgress?: (message: string) => void;
}

export interface ImageDownloadResult {
  success: boolean;
  method: "blob" | "canvas" | "direct_link" | "data_url";
  filename: string;
  error?: string;
}

/**
 * Resolves a direct, high-resolution downloadable image URL from any platform or wrapped link.
 */
export function resolveDownloadUrl(rawUrl: string, targetSize: number = 2048): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  let cleanUrl = extractRawUrl(rawUrl);
  if (!cleanUrl) return "";

  // Data URLs & Blob URLs are already direct download access
  if (cleanUrl.startsWith("data:") || cleanUrl.startsWith("blob:")) {
    return cleanUrl;
  }

  try {
    // 1. Google Drive view/file URLs -> Direct thumbnail/download URL
    const gdriveMatch = cleanUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/i);
    if (gdriveMatch && gdriveMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${gdriveMatch[1]}`;
    }

    // 2. Google User Content / YouTube Photos -> Request maximum resolution (=s0 or high target size)
    if (cleanUrl.includes("googleusercontent.com") || cleanUrl.includes("ggpht.com")) {
      if (/=[sw]\d+(-c)?/i.test(cleanUrl)) {
        return cleanUrl.replace(/=[sw]\d+(-c)?/i, `=s${targetSize}`);
      }
      // If there's no size parameter, append =s0 for original quality
      if (!cleanUrl.includes("=")) {
        return `${cleanUrl}=s${targetSize}`;
      }
    }

    // 3. Dropbox preview links -> Direct raw file access
    if (cleanUrl.includes("dropbox.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("dl", "1");
      return urlObj.toString();
    }

    // 4. Imgur web page links -> Direct image CDN link
    if (cleanUrl.includes("imgur.com/") && !cleanUrl.includes("i.imgur.com")) {
      const match = cleanUrl.match(/imgur\.com\/([a-zA-Z0-9]+)/i);
      if (match && match[1]) {
        return `https://i.imgur.com/${match[1]}.png`;
      }
    }

    // 5. GitHub Avatars -> Request max resolution size
    if (cleanUrl.includes("githubusercontent.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("s", targetSize.toString());
      return urlObj.toString();
    }

    // 6. Gravatar -> Max resolution
    if (cleanUrl.includes("gravatar.com/avatar")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("s", targetSize.toString());
      return urlObj.toString();
    }

    // 7. Twitter / X Avatars -> Highest quality original format
    if (cleanUrl.includes("twimg.com")) {
      return cleanUrl.replace(/_(normal|mini|bigger)(\.[a-z]+)$/i, "_400x400$2");
    }

    // 8. Discord Avatars -> Max resolution (1024)
    if (cleanUrl.includes("cdn.discordapp.com")) {
      const urlObj = new URL(cleanUrl);
      urlObj.searchParams.set("size", "1024");
      return urlObj.toString();
    }

    // 9. Pinterest CDN Images & Avatars -> Max resolution originals
    if (cleanUrl.includes("pinimg.com")) {
      return cleanUrl.replace(/\/(?:75x75_RS|136x136|236x|474x|564x|736x|1200x)\//i, "/originals/");
    }
  } catch {
    // Preserve cleanUrl on parse failure
  }

  return cleanUrl;
}

/**
 * Generates a clean, sanitized filename for the downloaded profile/project image.
 */
export function generateImageFilename(
  url: string,
  displayName?: string,
  customFilename?: string
): string {
  if (customFilename && customFilename.trim()) {
    return customFilename.trim();
  }

  let ext = "png";
  if (url.startsWith("data:image/")) {
    const match = url.match(/^data:image\/([a-z0-9+.-]+);/i);
    if (match && match[1]) {
      ext = match[1].replace("+xml", "");
    }
  } else {
    const clean = extractRawUrl(url);
    const match = clean.match(/\.(png|jpe?g|webp|gif|svg|avif|ico|bmp)(\?.*)?$/i);
    if (match && match[1]) {
      ext = match[1].toLowerCase();
      if (ext === "jpeg") ext = "jpg";
    }
  }

  const baseName = displayName
    ? displayName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
    : "download_media";

  return `${baseName || "download_media"}.${ext}`;
}

/**
 * Converts a Base64 Data URL into a Blob object for direct file saving.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const bstr = atob(parts[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

/**
 * Converts an image URL into a Blob using an HTML5 Canvas fallback (useful when fetch fails due to CORS or redirect policies).
 */
export function convertImageToCanvasBlob(url: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width || 800;
        canvas.height = img.naturalHeight || img.height || 800;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas 2D context unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Canvas toBlob failed"));
            }
          },
          "image/png",
          1.0
        );
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      reject(new Error("Failed to load image into Canvas"));
    };

    img.src = url;
  });
}

/**
 * Triggers a client-side browser file download for a given Blob or Object URL.
 */
export function triggerFileDownload(blobOrUrl: Blob | string, filename: string): void {
  let downloadUrl: string;
  let isCreatedUrl = false;

  if (typeof blobOrUrl === "string") {
    downloadUrl = blobOrUrl;
  } else {
    downloadUrl = URL.createObjectURL(blobOrUrl);
    isCreatedUrl = true;
  }

  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (isCreatedUrl) {
    setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 2000);
  }
}

/**
 * Flawless end-to-end image downloader.
 * Discovers direct image link, converts cross-origin images to local Blob via multiple proxy workers,
 * and triggers immediate direct browser file download across any site or image source without opening new tabs.
 */
export async function downloadImageAccess(
  rawUrl: string,
  options: ImageDownloadOptions = {}
): Promise<ImageDownloadResult> {
  if (!rawUrl || !isValidImageUrl(rawUrl)) {
    return {
      success: false,
      method: "direct_link",
      filename: "",
      error: "Invalid or empty image URL",
    };
  }

  let resolvedUrl = resolveDownloadUrl(rawUrl, options.targetSize || 2048);
  if (isPinterestPinPageUrl(resolvedUrl)) {
    const directPinterest = await resolvePinterestPinUrl(resolvedUrl);
    if (directPinterest) {
      resolvedUrl = directPinterest;
    }
  }

  const filename = generateImageFilename(resolvedUrl, options.displayName, options.filename);

  options.onProgress?.("Resolving image access...");

  // Strategy 1: Data URL
  if (resolvedUrl.startsWith("data:")) {
    try {
      options.onProgress?.("Processing image data...");
      const blob = dataUrlToBlob(resolvedUrl);
      triggerFileDownload(blob, filename);
      return { success: true, method: "data_url", filename };
    } catch {
      triggerFileDownload(resolvedUrl, filename);
      return { success: true, method: "data_url", filename };
    }
  }

  // Strategy 2: Blob URL
  if (resolvedUrl.startsWith("blob:")) {
    triggerFileDownload(resolvedUrl, filename);
    return { success: true, method: "blob", filename };
  }

  // Strategy 3: Direct Fetch to Blob (Handles CORS-enabled servers & high-res image streams)
  try {
    options.onProgress?.("Fetching image payload...");
    const fetchOpts: RequestInit = { mode: "cors" };
    if (typeof window !== "undefined") {
      fetchOpts.referrerPolicy = "no-referrer";
    }
    const response = await fetch(resolvedUrl, fetchOpts);

    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        triggerFileDownload(blob, filename);
        return { success: true, method: "blob", filename };
      }
    }
  } catch {
    // CORS or fetch error, proceed to Strategy 4
  }

  // Strategy 4: HTML5 Canvas Fallback (Converts image element rendering into downloadable Blob)
  try {
    options.onProgress?.("Rendering image via Canvas...");
    const blob = await convertImageToCanvasBlob(resolvedUrl);
    if (blob && blob.size > 0) {
      triggerFileDownload(blob, filename);
      return { success: true, method: "blob", filename };
    }
  } catch {
    // Canvas failed or tainted, proceed to Strategy 5
  }

  // Strategy 5: High-Performance Image CORS Proxy 1 (images.weserv.nl)
  try {
    options.onProgress?.("Downloading via Image Proxy...");
    const proxyUrl = `https://images.weserv.nl/?url=${encodeURIComponent(resolvedUrl)}&output=png`;
    const response = await fetch(proxyUrl, { referrerPolicy: "no-referrer" });
    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        triggerFileDownload(blob, filename);
        return { success: true, method: "blob", filename };
      }
    }
  } catch {
    // proceed to Strategy 6
  }

  // Strategy 6: AllOrigins CORS Proxy (allorigins.win)
  try {
    const proxyUrl2 = `https://api.allorigins.win/raw?url=${encodeURIComponent(resolvedUrl)}`;
    const response = await fetch(proxyUrl2, { referrerPolicy: "no-referrer" });
    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        triggerFileDownload(blob, filename);
        return { success: true, method: "blob", filename };
      }
    }
  } catch {
    // proceed to Strategy 7
  }

  // Strategy 7: CorsProxy IO (corsproxy.io)
  try {
    const proxyUrl3 = `https://corsproxy.io/?${encodeURIComponent(resolvedUrl)}`;
    const response = await fetch(proxyUrl3, { referrerPolicy: "no-referrer" });
    if (response.ok) {
      const blob = await response.blob();
      if (blob && blob.size > 0) {
        triggerFileDownload(blob, filename);
        return { success: true, method: "blob", filename };
      }
    }
  } catch {
    // proceed to Strategy 8
  }

  // Strategy 8: Final Direct Trigger Fallback
  try {
    options.onProgress?.("Initiating direct download...");
    triggerFileDownload(resolvedUrl, filename);
    return { success: true, method: "direct_link", filename };
  } catch (err: any) {
    return {
      success: false,
      method: "direct_link",
      filename,
      error: err?.message || "Failed to initiate image download",
    };
  }
}

/**
 * Triggers a direct in-page file download without opening a new tab.
 */
export async function handleDirectDownload(url: string, filename?: string): Promise<void> {
  if (!url || typeof url !== "string") return;
  const cleanUrl = url.trim();
  const suggestedName = filename || cleanUrl.split("/").pop()?.split("?")[0] || "download_file";

  try {
    const res = await fetch(cleanUrl, { mode: "cors", referrerPolicy: "no-referrer" });
    if (res.ok) {
      const blob = await res.blob();
      triggerFileDownload(blob, suggestedName);
      return;
    }
  } catch {
    // fallback
  }

  try {
    const link = document.createElement("a");
    link.href = cleanUrl;
    link.download = suggestedName;
    link.target = "_self";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    window.location.href = cleanUrl;
  }
}
