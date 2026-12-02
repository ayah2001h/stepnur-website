import { addDays, weekdayOf } from "./time";

/** One-hour sessions, Monday to Friday, 9:00–18:00 Beirut time (last session starts at 17:00). */
export const SLOT_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17] as const;
export const SLOT_TIMES = SLOT_HOURS.map((h) => `${String(h).padStart(2, "0")}:00`);
export const SESSION_MINUTES = 60;
export const BOOKING_WINDOW_DAYS = 90;

export const isWeekday = (date: string) => {
  const wd = weekdayOf(date);
  return wd >= 1 && wd <= 5;
};
export const isSlotTime = (time: string) => SLOT_TIMES.includes(time);
export const slotHour = (time: string) => Number(time.slice(0, 2));

/** Earliest bookable day is tomorrow; latest is 90 days ahead (Beirut dates). */
export function bookableRange(today: string) {
  return { min: addDays(today, 1), max: addDays(today, BOOKING_WINDOW_DAYS) };
}
export function isBookableDay(date: string, today: string) {
  const { min, max } = bookableRange(today);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= min && date <= max && isWeekday(date);
}

export const STAGE_IDS = ["launch", "stabilize", "develop"] as const;
export const FOCUS_IDS = ["strategy", "structure", "projects", "unsure"] as const;
