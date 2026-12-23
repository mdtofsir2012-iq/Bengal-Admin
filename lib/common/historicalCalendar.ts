/**
 * Historical Calendar Data & Utilities (1000 AD to 2026 AD)
 * Covers all years, months, and dates with accurate leap year calculation.
 */

export interface MonthInfo {
  monthNumber: number;
  name: string;
  days: number;
}

export interface YearCalendar {
  year: number;
  isLeapYear: boolean;
  months: {
    monthNumber: number;
    name: string;
    daysInMonth: number;
    dates: number[];
  }[];
}

/** Check if a year is a leap year (Gregorian / Proleptic Gregorian calendar rules) */
export function isLeapYear(year: number): boolean {
  if (year % 4 !== 0) return false;
  if (year % 100 !== 0) return true;
  return year % 400 === 0;
}

/** Get number of days in a specific month of a specific year */
export function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 1: // January
    case 3: // March
    case 5: // May
    case 7: // July
    case 8: // August
    case 10: // October
    case 12: // December
      return 31;
    case 4: // April
    case 6: // June
    case 9: // September
    case 11: // November
      return 30;
    case 2: // February
      return isLeapYear(year) ? 29 : 28;
    default:
      return 30;
  }
}

/** List of all years from 1000 to 2026 */
export const YEARS: number[] = Array.from({ length: 2026 - 1000 + 1 }, (_, i) => 1000 + i);

/** List of months with standard names */
export const MONTHS: { monthNumber: number; name: string }[] = [
  { monthNumber: 1, name: "January" },
  { monthNumber: 2, name: "February" },
  { monthNumber: 3, name: "March" },
  { monthNumber: 4, name: "April" },
  { monthNumber: 5, name: "May" },
  { monthNumber: 6, name: "June" },
  { monthNumber: 7, name: "July" },
  { monthNumber: 8, name: "August" },
  { monthNumber: 9, name: "September" },
  { monthNumber: 10, name: "October" },
  { monthNumber: 11, name: "November" },
  { monthNumber: 12, name: "December" },
];

/**
 * Generates structured calendar data for a given year (1000 to 2026).
 */
export function getYearCalendar(year: number): YearCalendar {
  const leap = isLeapYear(year);
  const monthsData = MONTHS.map((m) => {
    const daysInMonth = getDaysInMonth(year, m.monthNumber);
    const dates = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    return {
      monthNumber: m.monthNumber,
      name: m.name,
      daysInMonth,
      dates,
    };
  });

  return {
    year,
    isLeapYear: leap,
    months: monthsData,
  };
}

/**
 * Returns a complete dataset for the requested year range (default 1000 to 2026).
 * Note: Generating all 374,000+ individual date objects at once can be memory-heavy,
 * so this utility provides year-by-year or on-demand generation.
 */
export function* generateHistoricalYears(startYear = 1000, endYear = 2026): Generator<YearCalendar> {
  for (let y = startYear; y <= endYear; y++) {
    yield getYearCalendar(y);
  }
}

/** Summary metadata for validation */
export const HISTORICAL_CALENDAR_METADATA = {
  startYear: 1000,
  endYear: 2026,
  totalYears: 2026 - 1000 + 1,
  totalMonths: (2026 - 1000 + 1) * 12,
  description: "Complete historical calendar registry covering years 1000 AD to 2026 AD with accurate leap year tracking.",
};
