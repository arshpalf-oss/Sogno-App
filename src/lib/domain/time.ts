import type { BusinessHourDay, DeliverySlotDoc, HolidayClosure } from "./types";

export const STORE_TIMEZONE = "Asia/Kolkata";

export interface ISTParts {
  dateKey: string; // YYYY-MM-DD
  compactDate: string; // YYYYMMDD
  dayOfWeek: number; // 0 = Sun, 6 = Sat
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
  timeHHMM: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getISTParts(date: Date = new Date()): ISTParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const rawHour = Number(get("hour"));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get("minute"));
  const weekday = get("weekday");
  const dayOfWeek = WEEKDAY_MAP[weekday] ?? 0;

  return {
    dateKey: `${year}-${month}-${day}`,
    compactDate: `${year}${month}${day}`,
    dayOfWeek,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
    timeHHMM: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function parseHHMM(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return Math.max(0, Math.min(23, h)) * 60 + Math.max(0, Math.min(59, m));
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate()
  ).padStart(2, "0")}`;
}

export function dateKeyToDayOfWeek(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function formatDateKeyReadable(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export function formatISTTimestamp(iso: string | Date): string {
  const dt = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: STORE_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

export function getStoreOpenStatus(params: {
  now?: Date;
  businessHours: BusinessHourDay[];
  holidayClosures: HolidayClosure[];
  sameDayCutoffTime: string;
}): {
  isOpenNow: boolean;
  isHolidayToday: boolean;
  holidayReason?: string;
  pastSameDayCutoff: boolean;
  todayHours?: BusinessHourDay;
  notice: string;
} {
  const now = params.now ?? new Date();
  const ist = getISTParts(now);
  const holiday = params.holidayClosures.find((h) => h.date === ist.dateKey);
  const todayHours = params.businessHours.find((h) => h.day === ist.dayOfWeek);
  const cutoffMins = parseHHMM(params.sameDayCutoffTime);
  const pastSameDayCutoff = ist.minutesSinceMidnight >= cutoffMins;

  if (holiday) {
    return {
      isOpenNow: false,
      isHolidayToday: true,
      holidayReason: holiday.reason,
      pastSameDayCutoff: true,
      todayHours,
      notice: `Closed today (${holiday.reason}). You can schedule an order for an upcoming date.`,
    };
  }

  if (!todayHours || !todayHours.isOpen) {
    return {
      isOpenNow: false,
      isHolidayToday: false,
      pastSameDayCutoff: true,
      todayHours,
      notice: "Closed today for weekly rest. Scheduled orders are open for the next operating day.",
    };
  }

  const openMins = parseHHMM(todayHours.openTime);
  const closeMins = parseHHMM(todayHours.closeTime);
  const isOpenNow =
    ist.minutesSinceMidnight >= openMins && ist.minutesSinceMidnight < closeMins;

  let notice = `Open today ${todayHours.openTime}–${todayHours.closeTime} IST`;
  if (!isOpenNow && ist.minutesSinceMidnight < openMins) {
    notice = `Opens today at ${todayHours.openTime} IST · Same-day cutoff ${params.sameDayCutoffTime}`;
  } else if (pastSameDayCutoff || !isOpenNow) {
    notice = `Same-day cutoff (${params.sameDayCutoffTime} IST) has passed. Schedule for tomorrow or later.`;
  } else {
    notice = `Open now until ${todayHours.closeTime} IST · Same-day cutoff ${params.sameDayCutoffTime}`;
  }

  return {
    isOpenNow,
    isHolidayToday: false,
    pastSameDayCutoff,
    todayHours,
    notice,
  };
}

export interface AvailableSlotOption {
  slotId: string;
  code: string;
  dateKey: string;
  dateLabel: string;
  label: string;
  startTime: string;
  endTime: string;
  remaining: number;
  maxOrders: number;
  codAllowed: boolean;
  isAvailable: boolean;
  unavailableReason?: string;
}

export function getAvailableSlotsForWindow(params: {
  now?: Date;
  slots: DeliverySlotDoc[];
  fulfillmentType: "delivery" | "pickup";
  businessHours: BusinessHourDay[];
  holidayClosures: HolidayClosure[];
  sameDayCutoffTime: string;
  prepTimeMinutes: number;
  daysAhead?: number;
}): AvailableSlotOption[] {
  const now = params.now ?? new Date();
  const ist = getISTParts(now);
  const cutoffMins = parseHHMM(params.sameDayCutoffTime);
  const daysAhead = params.daysAhead ?? 4;
  const results: AvailableSlotOption[] = [];

  const matchingSlots = params.slots
    .filter(
      (s) =>
        s.isActive &&
        (s.fulfillmentType === "both" || s.fulfillmentType === params.fulfillmentType)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);

  for (let d = 0; d < daysAhead; d++) {
    const dateKey = addDaysToDateKey(ist.dateKey, d);
    const dow = dateKeyToDayOfWeek(dateKey);
    const dayHours = params.businessHours.find((h) => h.day === dow);
    if (!dayHours || !dayHours.isOpen) continue;
    if (params.holidayClosures.some((h) => h.date === dateKey)) continue;

    const isToday = d === 0;
    const dateLabel =
      d === 0 ? "Today" : d === 1 ? "Tomorrow" : formatDateKeyReadable(dateKey);

    for (const slot of matchingSlots) {
      if (slot.blackoutDates.includes(dateKey)) continue;

      const booked = slot.bookedByDate?.[dateKey] ?? 0;
      const remaining = Math.max(0, slot.maxOrders - booked);
      const startMins = parseHHMM(slot.startTime);
      const requiredLead = Math.max(slot.leadTimeMinutes, params.prepTimeMinutes);

      let isAvailable = true;
      let unavailableReason: string | undefined;

      if (remaining <= 0) {
        isAvailable = false;
        unavailableReason = "Slot full";
      } else if (isToday && ist.minutesSinceMidnight >= cutoffMins) {
        isAvailable = false;
        unavailableReason = "Same-day cutoff passed";
      } else if (isToday && ist.minutesSinceMidnight + requiredLead > startMins) {
        isAvailable = false;
        unavailableReason = "Not enough prep time";
      }

      results.push({
        slotId: slot._id,
        code: slot.code,
        dateKey,
        dateLabel,
        label: slot.label,
        startTime: slot.startTime,
        endTime: slot.endTime,
        remaining,
        maxOrders: slot.maxOrders,
        codAllowed: slot.codAllowed,
        isAvailable,
        unavailableReason,
      });
    }
  }

  return results;
}
