export interface CalendarEventInput {
  uid: string;
  title: string;
  startEpoch: number;
  endEpoch?: number | null;
  stampEpoch?: number;
  sequence?: number;
  location?: string;
  description?: string;
  url?: string;
  reminderMinutesBefore?: number;
}

export function escapeIcsText(value: string): string;
export function formatIcsUtcStamp(epochMs: number): string;
export function foldIcsLine(line: string): string;

export function buildIcsCalendar(options: {
  events: CalendarEventInput[];
  prodId?: string;
  nowEpoch?: number;
}): string;

export function buildGoogleCalendarLink(options: {
  title: string;
  startsAt?: string;
  endsAt?: string;
  startEpoch?: number;
  endEpoch?: number | null;
  timeZone?: string;
  location?: string;
  description?: string;
}): string | null;
