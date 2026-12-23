/**
 * Dedicated Product Preview Video Detector Utility (2011-2026)
 * Specifically handles product preview videos, trailer videos, demo videos,
 * YouTube videos, Vimeo videos, and direct video file extensions (.mp4, .webm, .ogg, .mov, .m4v, .mkv).
 */

import { extractRawUrl, isYouTubeUrl } from "./UrlDetector";

export const STANDARD_VIDEO_FIELD_NAMES = [
  "video",
  "videos",
  "videoUrl",
  "video_url",
  "videoURL",
  "videoUrls",
  "video_urls",
  "previewVideo",
  "preview_video",
  "previewVideoUrl",
  "preview_video_url",
  "demoVideo",
  "demo_video",
  "demoVideoUrl",
  "demo_video_url",
  "trailer",
  "trailerUrl",
  "trailer_url",
  "teaser",
  "teaserUrl",
  "teaser_url",
  "youtube",
  "youtubeUrl",
  "youtube_url",
  "vimeo",
  "vimeoUrl",
  "vimeo_url",
  "animation",
  "animationUrl",
  "animation_url",
  "mediaVideo",
  "media_video",
];

const VIDEO_FILE_EXTENSIONS = [
  ".mp4",
  ".webm",
  ".ogg",
  ".mov",
  ".m4v",
  ".mkv",
  ".avi",
  ".wmv",
  ".flv",
  ".m4p",
];

/**
 * Checks if a given field name is strictly a video preview field.
 */
export function isVideoField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();
  return STANDARD_VIDEO_FIELD_NAMES.some(
    (field) => lowerKey === field.toLowerCase() || lowerKey === field.toLowerCase().replace(/_/g, "")
  );
}

/**
 * Validates if the given input is a recognizable video URL (YouTube, Vimeo, or video file).
 */
export function isValidVideoUrl(input: unknown): boolean {
  if (!input || typeof input !== "string") return false;
  const clean = extractRawUrl(input).trim().toLowerCase();
  if (clean.length < 5) return false;

  if (isYouTubeUrl(clean)) return true;
  if (clean.includes("vimeo.com/")) return true;
  if (clean.startsWith("data:video/")) return true;
  if (clean.startsWith("blob:")) return true;

  if (
    !clean.startsWith("http://") &&
    !clean.startsWith("https://") &&
    !clean.startsWith("//") &&
    !clean.startsWith("/")
  ) {
    return false;
  }

  return VIDEO_FILE_EXTENSIONS.some((ext) => clean.includes(ext));
}

/**
 * Detects the first valid video URL from a product object or input.
 */
export function detectVideoUrl(input: unknown): string | null {
  if (!input) return null;

  if (typeof input === "string") {
    const raw = extractRawUrl(input);
    if (isValidVideoUrl(raw)) return raw;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      const detected = detectVideoUrl(item);
      if (detected) return detected;
    }
  }

  if (typeof input === "object" && input !== null) {
    const obj = input as Record<string, unknown>;

    // 1. Check explicit video fields first
    for (const key of Object.keys(obj)) {
      if (isVideoField(key)) {
        const val = obj[key];
        if (typeof val === "string") {
          const raw = extractRawUrl(val);
          if (isValidVideoUrl(raw)) return raw;
        } else if (Array.isArray(val) && val.length > 0) {
          for (const entry of val) {
            const detected = detectVideoUrl(entry);
            if (detected) return detected;
          }
        }
      }
    }

    // 2. Check standard video field names explicitly
    for (const field of STANDARD_VIDEO_FIELD_NAMES) {
      if (obj[field]) {
        const detected = detectVideoUrl(obj[field]);
        if (detected) return detected;
      }
    }
  }

  return null;
}

/**
 * Extracts the primary product preview video URL.
 */
export function getProductVideoUrl(productData: any): string | null {
  if (!productData) return null;
  return detectVideoUrl(productData);
}
