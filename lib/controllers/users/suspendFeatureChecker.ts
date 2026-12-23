/**
 * Suspend Feature Checker Utility (2011-2026)
 * Checks user database records strictly against standard industry suspension, deactivation, locking, and freezing field names.
 * Non-overlapping with ban, block, or other feature fields.
 */

export const STANDARD_SUSPEND_FIELDS = [
  "isSuspended",
  "suspended",
  "is_suspended",
  "suspend",
  "isDeactivated",
  "is_deactivated",
  "deactivated",
  "deactivate",
  "isLocked",
  "is_locked",
  "locked",
  "lock",
  "userSuspended",
  "user_suspended",
  "isUserSuspended",
  "is_user_suspended",
  "accountSuspended",
  "account_suspended",
  "isAccountSuspended",
  "is_account_suspended",
  "suspensionStatus",
  "suspension_status",
  "suspendStatus",
  "suspend_status",
  "suspendedAt",
  "suspended_at",
  "suspendReason",
  "suspend_reason",
  "isFrozen",
  "is_frozen",
  "frozen",
  "freeze",
  "accountLocked",
  "account_locked",
  "isAccountLocked",
  "is_account_locked",
];

export interface SuspendCheckResult {
  hasSuspendField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkUserSuspendCapability(user: Record<string, any>): SuspendCheckResult {
  if (!user) {
    return {
      hasSuspendField: false,
      detectedField: null,
      message: "User record is empty. Suspend feature unavailable.",
    };
  }

  const keys = Object.keys(user);
  const foundKey = keys.find(
    (k) =>
      STANDARD_SUSPEND_FIELDS.includes(k) ||
      STANDARD_SUSPEND_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (!foundKey) {
    return {
      hasSuspendField: false,
      detectedField: null,
      message: "No suspend field found in user document. Please add a suspend field (e.g. 'isSuspended') to your database.",
    };
  }

  return {
    hasSuspendField: true,
    detectedField: foundKey,
    message: `Suspend field '${foundKey}' found.`,
  };
}
