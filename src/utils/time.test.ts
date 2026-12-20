import { createTheme, Field, FieldType } from '@grafana/data';
import { tickTimeFormat, toTimeField } from './time';

const theme = createTheme();

const field = (type: FieldType, values: unknown[]): Field => ({ name: 'when', type, config: {}, values });

describe('toTimeField', () => {
  it('returns undefined when there is no field', () => {
    expect(toTimeField(undefined, 'utc', theme)).toBeUndefined();
  });

  it('returns time fields unchanged', () => {
    const time = field(FieldType.time, [1000]);
    expect(toTimeField(time, 'utc', theme)).toBe(time);
  });

  it('treats number fields as epoch milliseconds', () => {
    const converted = toTimeField(field(FieldType.number, [1767600000000]), 'utc', theme)!;
    expect(converted.type).toBe(FieldType.time);
    expect(converted.values).toEqual([1767600000000]);
    expect(converted.display!(1767600000000).text).toBe('2026-01-05 08:00:00');
  });

  it('parses string fields as dates and keeps empty cells empty', () => {
    const converted = toTimeField(field(FieldType.string, ['2026-01-05T08:00:00Z', null, '']), 'utc', theme)!;
    expect(converted.type).toBe(FieldType.time);
    expect(converted.values).toEqual([1767600000000, null, '']);
  });
});

describe('tickTimeFormat', () => {
  const start = 1767600000000;
  const minute = 60_000;

  it('shows seconds for dense ticks', () => {
    expect(tickTimeFormat(10, start, start + 5 * minute)).toBe('HH:mm:ss');
  });

  it('shows hours and minutes within a day', () => {
    expect(tickTimeFormat(10, start, start + 6 * 60 * minute)).toBe('HH:mm');
  });

  it('shows the date for ranges of several days', () => {
    expect(tickTimeFormat(10, start, start + 30 * 24 * 60 * minute)).toBe('MM/DD');
  });
});
