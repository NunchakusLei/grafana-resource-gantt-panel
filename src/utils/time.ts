import { Field, FieldType, getDisplayProcessor, GrafanaTheme2, systemDateFormats } from '@grafana/data';
import { TimeZone } from '@grafana/schema';
import dayjs from 'dayjs';

/**
 * Returns a time field for the given field. Number fields are treated as
 * epoch milliseconds and string fields are parsed as dates, so that queries
 * which return timestamps as text or numbers still work.
 */
export const toTimeField = (
  field: Field | undefined,
  timeZone: TimeZone,
  theme: GrafanaTheme2
): Field<number> | undefined => {
  if (!field) {
    return undefined;
  }

  if (field.type === FieldType.number) {
    const converted: Field<number> = { ...field, type: FieldType.time };
    converted.display = getDisplayProcessor({ field: converted, timeZone, theme });
    return converted;
  }

  if (field.type === FieldType.string) {
    const converted: Field<number> = {
      ...field,
      type: FieldType.time,
      values: field.values.map((v) => (v === null || v === undefined || v === '' ? v : dayjs(v).valueOf())),
    };
    converted.display = getDisplayProcessor({ field: converted, timeZone, theme });
    return converted;
  }

  return field;
};

const oneDay = 86400000;
const oneYear = 31536000000;

/**
 * Picks a date format for axis ticks from the tick density. Replaces
 * `graphTimeFormat`, which was removed from @grafana/ui.
 */
export const tickTimeFormat = (ticks: number, min: number, max: number): string => {
  if (min && max && ticks) {
    const range = max - min;
    const secPerTick = range / ticks / 1000;

    if (secPerTick <= 10) {
      return systemDateFormats.interval.millisecond;
    }
    if (secPerTick <= 45) {
      return systemDateFormats.interval.second;
    }
    if (range <= oneDay) {
      return systemDateFormats.interval.minute;
    }
    if (secPerTick <= 80000) {
      return systemDateFormats.interval.hour;
    }
    if (range <= oneYear) {
      return systemDateFormats.interval.day;
    }
    if (secPerTick <= 31536000) {
      return systemDateFormats.interval.month;
    }
    return systemDateFormats.interval.year;
  }

  return systemDateFormats.interval.minute;
};
