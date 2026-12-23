/**
 * Dedicated Banner Auto-Delete, Expiry & TTL Detector Utility
 * Specifically detects auto-delete days, expiration duration, TTL, and valid days fields in banner records.
 */

export const STANDARD_BANNER_AUTODELETE_FIELDS = [
  "autoDelete",
  "auto_delete",
  "autoDeleteDays",
  "auto_delete_days",
  "deleteAfter",
  "delete_after",
  "deleteAfterDays",
  "delete_after_days",
  "expiresIn",
  "expires_in",
  "expireDays",
  "expire_days",
  "expiration",
  "validDays",
  "valid_days",
  "ttl",
  "duration",
  "expiry",
  "expiryDate",
  "expiry_date",
  "removeAfter",
  "remove_after",
  "autoRemove",
  "auto_remove",
];

export interface BannerAutoDeleteCheckResult {
  hasAutoDeleteField: boolean;
  detectedField: string | null;
  autoDeleteValue: any;
  message: string;
}

/**
 * Checks if a given field key is specifically a banner auto-delete or expiry field.
 */
export function isBannerAutoDeleteField(key: string): boolean {
  if (!key) return false;
  const lowerKey = key.trim().toLowerCase();

  // Exclude image, link, name, description, status or priority fields
  if (
    /^(id|_id|name|title|heading|label|description|desc|subtitle|summary|details|image|img|banner|link|url|status|active|enabled|priority|order|sort)/i.test(lowerKey)
  ) {
    return false;
  }

  // 1. Exact match or substring match against standard auto-delete/expiry fields
  if (
    STANDARD_BANNER_AUTODELETE_FIELDS.some(
      (f) => lowerKey === f.toLowerCase() || lowerKey.includes(f.toLowerCase())
    )
  ) {
    return true;
  }

  // 2. Keyword heuristic match
  return /autodelete|deleteafter|expires|expire|validDays|ttl|duration|expiry|removeafter/i.test(lowerKey);
}

/**
 * Extracts and detects the auto-delete / expiration duration or days from a banner record.
 * Returns null if no auto-delete field exists.
 */
export function detectBannerAutoDelete(
  banner: Record<string, any> | null | undefined
): any {
  if (!banner || typeof banner !== "object") return null;

  const keys = Object.keys(banner);

  // 1. Check exact matches for standard auto-delete fields first
  for (const field of STANDARD_BANNER_AUTODELETE_FIELDS) {
    const matchedKey = keys.find((k) => k.toLowerCase() === field.toLowerCase());
    if (matchedKey && banner[matchedKey] !== undefined && banner[matchedKey] !== null) {
      return banner[matchedKey];
    }
  }

  // 2. Scan keys matching auto-delete/expiry keywords
  for (const key of keys) {
    if (isBannerAutoDeleteField(key) && banner[key] !== undefined && banner[key] !== null) {
      return banner[key];
    }
  }

  return null;
}

/**
 * Checks banner database records for auto-delete / expiry field capability.
 */
export function checkBannerAutoDeleteCapability(
  banner: Record<string, any>
): BannerAutoDeleteCheckResult {
  if (!banner) {
    return {
      hasAutoDeleteField: false,
      detectedField: null,
      autoDeleteValue: null,
      message: "Banner record is empty. Auto-delete feature unavailable.",
    };
  }

  const keys = Object.keys(banner);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BANNER_AUTODELETE_FIELDS.includes(k) ||
      STANDARD_BANNER_AUTODELETE_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
      isBannerAutoDeleteField(k)
  );

  const autoDeleteValue = detectBannerAutoDelete(banner);

  if (!foundKey && autoDeleteValue === null) {
    return {
      hasAutoDeleteField: false,
      detectedField: null,
      autoDeleteValue: null,
      message: "No auto-delete or expiry duration field found in banner document.",
    };
  }

  return {
    hasAutoDeleteField: true,
    detectedField: foundKey || "autoDelete",
    autoDeleteValue: autoDeleteValue,
    message: `Banner auto-delete/expiry field '${foundKey || "autoDelete"}' found.`,
  };
}

/**
 * Parses an auto-delete value (ISO date string, timestamp, or number of days/seconds) into a target expiration epoch timestamp in milliseconds.
 */
export function parseAutoDeleteExpiry(val: any, createdAtVal?: any): number | null {
  if (val === null || val === undefined || val === "") return null;

  // 1. ISO string, Date instance, or Firestore Timestamp
  if (typeof val === "string" && val.trim() !== "") {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.getTime();
    }
  } else if (val instanceof Date) {
    return val.getTime();
  } else if (typeof val === "object" && val !== null && (val.seconds !== undefined || val._seconds !== undefined)) {
    const secs = val.seconds ?? val._seconds;
    return secs * 1000;
  }

  // 2. Numeric duration (days or seconds)
  if (typeof val === "number" && !isNaN(val) && val > 0) {
    let createdAtMs = Date.now();
    if (createdAtVal) {
      if (typeof createdAtVal === "string") {
        const cd = new Date(createdAtVal);
        if (!isNaN(cd.getTime())) createdAtMs = cd.getTime();
      } else if (typeof createdAtVal === "number") {
        createdAtMs = createdAtVal < 10000000000 ? createdAtVal * 1000 : createdAtVal;
      }
    }
    // If value < 1000, treat as number of days; if larger, treat as seconds or ms
    if (val < 1000) {
      return createdAtMs + val * 86400 * 1000;
    }
    if (val < 10000000000) {
      return createdAtMs + val * 1000;
    }
    return val;
  }

  return null;
}

/**
 * Calculates and formats the remaining time countdown string until auto-deletion.
 */
export function formatRemainingTime(expiryMs: number): { text: string; isExpired: boolean } {
  const now = Date.now();
  const diffMs = expiryMs - now;

  if (diffMs <= 0) {
    return { text: "Expired (Deleting...)", isExpired: true };
  }

  const totalSecs = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return { text: `${parts.join(" ")} left`, isExpired: false };
}
