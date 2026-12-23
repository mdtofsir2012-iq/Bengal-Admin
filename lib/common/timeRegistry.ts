/**
 * Time Registry & Utilities (Hours, Minutes, Seconds)
 * Provides comprehensive time constants, arrays, and formatting functions.
 */

export interface TimeObject {
  hour: number;
  minute: number;
  second: number;
}

/** Hours in a day (0 to 23) */
export const HOURS: number[] = Array.from({ length: 24 }, (_, i) => i);

/** 12-Hour format hours (1 to 12) */
export const HOURS_12: number[] = Array.from({ length: 12 }, (_, i) => i + 1);

/** Minutes in an hour (0 to 59) */
export const MINUTES: number[] = Array.from({ length: 60 }, (_, i) => i);

/** Seconds in a minute (0 to 59) */
export const SECONDS: number[] = Array.from({ length: 60 }, (_, i) => i);

/** AM/PM periods */
export const PERIODS = ["AM", "PM"] as const;

/**
 * Formats hour, minute, second into 24-hour string (HH:MM:SS)
 */
export function formatTime24(hour: number, minute: number, second: number): string {
  const h = String(Math.max(0, Math.min(23, hour))).padStart(2, "0");
  const m = String(Math.max(0, Math.min(59, minute))).padStart(2, "0");
  const s = String(Math.max(0, Math.min(59, second))).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/**
 * Formats hour, minute, second into 12-hour string with AM/PM (hh:mm:ss AM/PM)
 */
export function formatTime12(hour: number, minute: number, second: number): string {
  const h24 = Math.max(0, Math.min(23, hour));
  const period = h24 >= 12 ? "PM" : "AM";
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;

  const h = String(h12).padStart(2, "0");
  const m = String(Math.max(0, Math.min(59, minute))).padStart(2, "0");
  const s = String(Math.max(0, Math.min(59, second))).padStart(2, "0");
  return `${h}:${m}:${s} ${period}`;
}

/**
 * Parses a time string (HH:MM:SS or HH:MM) into a TimeObject
 */
export function parseTime(timeStr: string): TimeObject | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) return null;

  const hour = parseInt(parts[0], 10);
  const minute = parseInt(parts[1], 10);
  const second = parts[2] ? parseInt(parts[2], 10) : 0;

  if (isNaN(hour) || isNaN(minute) || isNaN(second)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;

  return { hour, minute, second };
}

/** Metadata for validation */
export const TIME_REGISTRY_METADATA = {
  hoursTotal: 24,
  minutesTotal: 60,
  secondsTotal: 60,
  description: "Complete time registry and formatting utility containing hours (0-23), minutes (0-59), and seconds (0-59).",
};
