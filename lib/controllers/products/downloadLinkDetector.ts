/**
 * Advanced Dedicated Download Link Detector Utility (2011-2026)
 * Specifically handles download links, APK URLs, setup files, releases, document links,
 * file extensions (.apk, .zip, .pdf, .exe, .dmg, .pkg, .deb, .rpm, .rar, .7z, .tar, .gz),
 * and cloud/storage download paths (Google Drive, Dropbox, Mega, GitHub Releases, MediaFire, OneDrive).
 */

export const STANDARD_DOWNLOAD_FIELD_NAMES = [
  "download",
  "downloadLink",
  "download_link",
  "downloadUrl",
  "downloadURL",
  "download_url",
  "downloadUri",
  "download_uri",
  "apkUrl",
  "apk_url",
  "fileUrl",
  "file_url",
  "fileDownload",
  "file_download",
  "installerUrl",
  "installer_url",
  "setupUrl",
  "setup_url",
  "zipUrl",
  "zip_url",
  "releaseUrl",
  "release_url",
  "sourceUrl",
  "source_url",
  "binaryUrl",
  "binary_url",
  "patchUrl",
  "patch_url",
  "externalLink",
  "external_link",
  "mirrorUrl",
  "mirror_url",
  "documentUrl",
  "document_url",
  "pdfUrl",
  "pdf_url",
  "softwareUrl",
  "software_url",
  "fileLink",
  "file_link",
  "assetUrl",
  "asset_url",
  "resourceDownloadUrl",
  "resource_download_url",
  "digitalDownloadUrl",
  "digital_download_url",
  "firmwareUrl",
  "firmware_url",
  "driverUrl",
  "driver_url",
  "packageUrl",
  "package_url",
  "file",
  "attachment",
  "document",
  "archive",
  "installer",
  "setup",
  "apk",
  "patch",
  "update",
];

const DOWNLOAD_FILE_EXTENSIONS = [
  ".apk",
  ".zip",
  ".pdf",
  ".exe",
  ".dmg",
  ".pkg",
  ".deb",
  ".rpm",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".csv",
  ".txt",
  ".msi",
  ".ipa",
  ".bin",
  ".iso",
  ".img",
];

const DOWNLOAD_URL_PATTERNS = [
  "/download",
  "/releases/",
  "/raw/",
  "/artifact/",
  "/dist/",
  "github.com",
  "drive.google.com",
  "dropbox.com",
  "mega.nz",
  "mediafire.com",
  "onedrive.live.com",
  "1drv.ms",
  "mega.co.nz",
];

/**
 * Advanced check if a given field name or value indicates a download link.
 */
export function isDownloadLinkField(key: string, sampleValue?: any): boolean {
  if (!key && !sampleValue) return false;

  const lowerKey = key ? key.trim().toLowerCase() : "";

  // 1. Check against standard download field names or substrings
  if (lowerKey) {
    if (STANDARD_DOWNLOAD_FIELD_NAMES.some((f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase()))) {
      return true;
    }
  }

  // 2. Check sample value heuristics (if provided and is string URL)
  if (sampleValue && typeof sampleValue === "string") {
    const valLower = sampleValue.trim().toLowerCase();
    if (valLower.startsWith("http://") || valLower.startsWith("https://") || valLower.startsWith("/")) {
      // Check if URL ends with or contains download extensions or patterns
      if (DOWNLOAD_FILE_EXTENSIONS.some((ext) => valLower.includes(ext))) {
        return true;
      }
      if (DOWNLOAD_URL_PATTERNS.some((pattern) => valLower.includes(pattern))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Advanced extraction of download link URL from product object.
 */
export function extractDownloadLink(productData: any): string | null {
  if (!productData || typeof productData !== "object") {
    return null;
  }

  // 1. Check standard fields first
  for (const field of STANDARD_DOWNLOAD_FIELD_NAMES) {
    if (productData[field] && typeof productData[field] === "string" && productData[field].trim() !== "") {
      const val = productData[field].trim();
      if (val.startsWith("http://") || val.startsWith("https://") || val.startsWith("/")) {
        return val;
      }
    }
  }

  // 2. Heuristic scan of all object keys and values
  const objectKeys = Object.keys(productData);
  for (const key of objectKeys) {
    const value = productData[key];
    if (typeof value === "string" && value.trim() !== "") {
      const val = value.trim();
      if (
        (val.startsWith("http://") || val.startsWith("https://") || val.startsWith("/")) &&
        isDownloadLinkField(key, val)
      ) {
        return val;
      }
    }
  }

  // 3. Fallback: scan any URL value matching download extensions/patterns even if key wasn't explicitly matched
  for (const key of objectKeys) {
    const value = productData[key];
    if (typeof value === "string" && value.trim() !== "") {
      const val = value.trim();
      const valLower = val.toLowerCase();
      if (
        (valLower.startsWith("http://") || valLower.startsWith("https://") || valLower.startsWith("/")) &&
        (DOWNLOAD_FILE_EXTENSIONS.some((ext) => valLower.includes(ext)) ||
         DOWNLOAD_URL_PATTERNS.some((pattern) => valLower.includes(pattern)))
      ) {
        return val;
      }
    }
  }

  return null;
}
