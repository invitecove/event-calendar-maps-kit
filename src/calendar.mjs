const encoder = new TextEncoder();
const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

export function escapeIcsText(value) {
  return String(value ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll('\r', '')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

export function formatIcsUtcStamp(epochMs) {
  if (!Number.isFinite(epochMs)) {
    throw new RangeError('epochMs must be a finite timestamp');
  }
  return new Date(epochMs)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

/**
 * RFC 5545 Section 3.1 line folding at 75 UTF-8 octets (not UTF-16 code units).
 */
export function foldIcsLine(line) {
  let output = '';
  let byteLength = 0;
  for (const char of String(line)) {
    const size = encoder.encode(char).length;
    if (byteLength + size > 75) {
      output += '\r\n ';
      byteLength = 1;
    }
    output += char;
    byteLength += size;
  }
  return output;
}

export function buildIcsCalendar({
  events,
  prodId = '-//InviteCove//Event Calendar Kit//EN',
  nowEpoch = Date.now(),
}) {
  if (!Array.isArray(events) || events.length === 0) {
    throw new RangeError('events must be a non-empty array');
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
  ];

  for (const item of events) {
    const uid = String(item.uid ?? '').trim();
    if (!uid) throw new RangeError('Each event requires a non-empty uid');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${formatIcsUtcStamp(item.stampEpoch ?? nowEpoch)}`);
    if (typeof item.sequence === 'number' && Number.isInteger(item.sequence)) {
      lines.push(`SEQUENCE:${item.sequence}`);
    }
    lines.push(`DTSTART:${formatIcsUtcStamp(item.startEpoch)}`);
    if (
      typeof item.endEpoch === 'number' &&
      Number.isFinite(item.endEpoch) &&
      item.endEpoch > item.startEpoch
    ) {
      lines.push(`DTEND:${formatIcsUtcStamp(item.endEpoch)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(item.title || 'Event')}`);
    if (item.location) {
      lines.push(`LOCATION:${escapeIcsText(item.location)}`);
    }
    if (item.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(item.description)}`);
    }
    if (item.url) {
      lines.push(`URL:${item.url}`);
    }
    if (typeof item.reminderMinutesBefore === 'number') {
      const mins = Math.max(0, Math.round(item.reminderMinutesBefore));
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`TRIGGER:-PT${mins}M`);
      lines.push(
        `DESCRIPTION:${escapeIcsText(item.title || 'Event reminder')}`
      );
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

function wallTimeToGoogleStamp(value) {
  const match = String(value ?? '').match(
    /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/
  );
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3]}T${match[4]}${match[5]}00`;
}

export function buildGoogleCalendarLink({
  title,
  startsAt,
  endsAt,
  startEpoch,
  endEpoch,
  timeZone,
  location,
  description,
}) {
  let dates = null;
  let useTimeZone = false;

  if (typeof startEpoch === 'number' && Number.isFinite(startEpoch)) {
    const resolvedEnd =
      typeof endEpoch === 'number' &&
      Number.isFinite(endEpoch) &&
      endEpoch > startEpoch
        ? endEpoch
        : startEpoch + DEFAULT_DURATION_MS;
    dates = `${formatIcsUtcStamp(startEpoch)}/${formatIcsUtcStamp(resolvedEnd)}`;
  } else {
    const startWall = wallTimeToGoogleStamp(startsAt);
    if (!startWall) return null;
    const endWall = endsAt ? wallTimeToGoogleStamp(endsAt) : null;
    if (endWall && endWall > startWall) {
      dates = `${startWall}/${endWall}`;
    } else {
      const startMs = Date.parse(`${startsAt}:00Z`);
      if (!Number.isFinite(startMs)) return null;
      const fallbackEnd = new Date(startMs + DEFAULT_DURATION_MS)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}Z$/, '');
      dates = `${startWall}/${fallbackEnd}`;
    }
    useTimeZone = Boolean(timeZone);
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: String(title ?? '').trim() || 'Event',
    dates,
  });
  if (useTimeZone && timeZone) params.set('ctz', timeZone);
  if (location) params.set('location', location);
  if (description) params.set('details', description);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
