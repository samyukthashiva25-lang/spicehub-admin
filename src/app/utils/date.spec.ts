import { parseTimestamp } from './date';

describe('parseTimestamp', () => {
  it('parses ISO-8601 strings', () => {
    expect(parseTimestamp('2026-06-02T10:11:12Z')?.toISOString()).toBe('2026-06-02T10:11:12.000Z');
  });

  it('parses legacy Java Date.toString() values in UTC', () => {
    expect(parseTimestamp('Mon Jun 02 10:11:12 UTC 2026')?.toISOString()).toBe('2026-06-02T10:11:12.000Z');
  });

  it('parses legacy IST values', () => {
    expect(parseTimestamp('Mon Jun 02 15:41:12 IST 2026')?.toISOString()).toBe('2026-06-02T10:11:12.000Z');
  });

  it('returns null for missing or garbage values', () => {
    expect(parseTimestamp(null)).toBeNull();
    expect(parseTimestamp('')).toBeNull();
    expect(parseTimestamp('not a date')).toBeNull();
  });
});
