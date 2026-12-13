const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

/** Offsets (minutes east of UTC) for zone abbreviations seen in legacy Java Date.toString() output. */
const ZONE_OFFSETS: Record<string, number> = {
  UTC: 0, GMT: 0, Z: 0, IST: 330,
};

// e.g. "Mon Jun 02 10:11:12 UTC 2026" (java.util.Date#toString)
const LEGACY_JAVA_DATE = /^[A-Za-z]{3} ([A-Za-z]{3}) (\d{1,2}) (\d{2}):(\d{2}):(\d{2}) ([A-Za-z]+)(?:([+-])(\d{2}):?(\d{2}))? (\d{4})$/;

/**
 * Parses an order timestamp: ISO-8601 (current format) or the legacy Java
 * Date.toString() format. Returns null when the value cannot be parsed.
 */
export function parseTimestamp(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof value !== 'string') return null;

  const text = value.trim();
  const legacy = LEGACY_JAVA_DATE.exec(text);
  if (legacy) {
    const [, mon, day, hh, mm, ss, zone, sign, offH, offM, year] = legacy;
    const month = MONTHS[mon];
    if (month === undefined) return null;
    let offset = ZONE_OFFSETS[zone.toUpperCase()];
    if (sign) {
      offset = (sign === '-' ? -1 : 1) * (Number(offH) * 60 + Number(offM));
    }
    if (offset === undefined) offset = 0; // unknown zone: assume UTC rather than failing
    const utcMs = Date.UTC(Number(year), month, Number(day), Number(hh), Number(mm), Number(ss));
    const d = new Date(utcMs - offset * 60_000);
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(text);
  return isNaN(d.getTime()) ? null : d;
}
