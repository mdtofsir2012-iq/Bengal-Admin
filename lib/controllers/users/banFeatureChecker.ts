/**
 * Ban Feature Checker Utility
 * Checks user database records strictly against standard industry ban field names (2011-2026).
 * Non-overlapping with suspension, blocking, restriction, or deactivation fields.
 */

export const STANDARD_BAN_FIELDS = [
  "isBanned",
  "banned",
  "is_banned",
  "ban",
  "userBanned",
  "user_banned",
  "isBannedUser",
  "is_banned_user",
  "bannedStatus",
  "banned_status",
  "banStatus",
  "ban_status",
  "accountBanned",
  "account_banned",
  "isAccountBanned",
  "is_account_banned",
  "bannedAt",
  "banned_at",
  "banReason",
  "ban_reason",
  "bannedBy",
  "banned_by",
  "isPermanentlyBanned",
  "is_permanently_banned",
  "permanentBan",
  "permanent_ban",
  "temporaryBan",
  "temporary_ban",
  "isTemporarilyBanned",
  "is_temporarily_banned",
  "globalBan",
  "global_ban",
  "isGlobalBanned",
  "is_global_banned",
];

export interface BanCheckResult {
  hasBanField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkUserBanCapability(user: Record<string, any>): BanCheckResult {
  if (!user) {
    return {
      hasBanField: false,
      detectedField: null,
      message: "User record is empty. Ban feature unavailable.",
    };
  }

  const keys = Object.keys(user);
  const foundKey = keys.find(
    (k) =>
      STANDARD_BAN_FIELDS.includes(k) ||
      STANDARD_BAN_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (!foundKey) {
    return {
      hasBanField: false,
      detectedField: null,
      message: "No ban field found in user document. Please add a ban field (e.g. 'isBanned') to your database.",
    };
  }

  return {
    hasBanField: true,
    detectedField: foundKey,
    message: `Ban field '${foundKey}' found.`,
  };
}
