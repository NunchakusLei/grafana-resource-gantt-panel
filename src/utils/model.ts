/**
 * Pure layout logic for the chart: which segments a step draws in each view,
 * which bars are focused, and how processes are listed. Kept free of React and
 * Grafana so it can be unit tested directly.
 */

/** Which times the chart draws when planned times are configured. */
export type ViewMode = 'planned' | 'plannedAligned' | 'actual' | 'overlaid';

/** What happens to bars outside the focused process. */
export type FocusMode = 'dim' | 'hide';

/** One bar: a step on one row. A step on several resources is several bars with the same `stepKey`. */
export interface Bar {
  /** Row index in the data frame. */
  index: number;
  /** Step name. */
  label: string;
  /** The Y-axis row the bar is drawn on. */
  rowKey: string;
  /** Bars with the same key are the same step. */
  stepKey: string;
  processId?: string;
  processName?: string;
  /** Start and end. These are the actual times when planned times are configured. */
  start?: number;
  end?: number;
  plannedStart?: number;
  plannedEnd?: number;
}

/** A time span. An undefined side is open and extends to the edge of the chart. */
export interface Segment {
  start?: number;
  end?: number;
}

export interface BarLayout {
  /** The filled bar. */
  solid?: Segment;
  /** The outlined bar that stands for the plan. It is drawn behind the filled bar when there is one. */
  outline?: Segment;
}

const isSet = (value: number | undefined | null): value is number =>
  value !== undefined && value !== null && !Number.isNaN(value) && value !== 0;

/**
 * Returns the segments to draw for a bar.
 *
 * - No mode (planned times not configured): one filled bar from start to end,
 *   where a missing side extends to the edge of the chart.
 * - `planned`: the plan at its planned times, as an outlined bar like the one
 *   in the overlaid view.
 * - `plannedAligned`: only the plan, placed as in the overlaid view: anchored
 *   at the actual start once a step has started, at the planned times before.
 * - `actual`: the execution at its actual times. A started step that has not
 *   ended is drawn up to `now`.
 * - `overlaid`: both. Once a step has started, the outlined bar is anchored at
 *   the actual start and lasts the planned duration, so the two bars compare
 *   durations without the delay inherited from earlier steps. A step that has
 *   not started shows only its outlined bar at the planned times.
 */
export const layoutBar = (bar: Bar, mode: ViewMode | undefined, now: number): BarLayout => {
  if (!mode) {
    return {
      solid: {
        start: isSet(bar.start) ? bar.start : undefined,
        end: isSet(bar.end) ? bar.end : undefined,
      },
    };
  }

  const hasPlan = isSet(bar.plannedStart) && isSet(bar.plannedEnd);
  const planned: Segment | undefined = hasPlan ? { start: bar.plannedStart, end: bar.plannedEnd } : undefined;
  const actual: Segment | undefined = isSet(bar.start)
    ? { start: bar.start, end: isSet(bar.end) ? bar.end : Math.max(now, bar.start) }
    : undefined;

  switch (mode) {
    case 'planned':
      return { outline: planned };
    case 'plannedAligned':
      if (!actual) {
        return { outline: planned };
      }
      return {
        outline: hasPlan
          ? { start: actual.start, end: actual.start! + (bar.plannedEnd! - bar.plannedStart!) }
          : undefined,
      };
    case 'actual':
      return { solid: actual };
    case 'overlaid':
      if (!actual) {
        return { outline: planned };
      }
      return {
        solid: actual,
        outline: hasPlan
          ? { start: actual.start, end: actual.start! + (bar.plannedEnd! - bar.plannedStart!) }
          : undefined,
      };
  }
};

/** The time span covered by a layout, or undefined if it draws nothing. */
export const layoutExtent = (layout: BarLayout): Segment | undefined => {
  const segments = [layout.solid, layout.outline].filter((s): s is Segment => s !== undefined);
  if (segments.length === 0) {
    return undefined;
  }
  return {
    start: segments.some((s) => s.start === undefined) ? undefined : Math.min(...segments.map((s) => s.start!)),
    end: segments.some((s) => s.end === undefined) ? undefined : Math.max(...segments.map((s) => s.end!)),
  };
};

/** Whether a span overlaps the range [from, to]. Open sides always overlap. */
export const overlaps = (segment: Segment, from: number, to: number): boolean =>
  (segment.start === undefined || segment.start <= to) && (segment.end === undefined || segment.end >= from);

const ID_PREFIX = 'id:';
const NAME_PREFIX = 'name:';

/** Focus key for one process. */
export const processFocusKey = (processId: string): string => ID_PREFIX + processId;

/** Focus key for every process with the given name. */
export const nameFocusKey = (processName: string): string => NAME_PREFIX + processName;

/** Whether a bar belongs to the focused process or processes. Everything is focused when there is no focus. */
export const isFocused = (bar: Bar, focusKey: string | undefined): boolean => {
  if (!focusKey) {
    return true;
  }
  if (focusKey.startsWith(ID_PREFIX)) {
    return bar.processId === focusKey.slice(ID_PREFIX.length);
  }
  if (focusKey.startsWith(NAME_PREFIX)) {
    return bar.processName === focusKey.slice(NAME_PREFIX.length);
  }
  return true;
};

export interface FocusOption {
  value: string;
  label: string;
  description?: string;
}

/**
 * Lists what can be focused: every process, labelled by its name and start
 * time so that two runs of the same process can be told apart (with a running
 * number if those are equal too), followed by one "all" entry for each name
 * that occurs more than once.
 */
export const focusOptions = (bars: Bar[], formatTime: (time: number) => string): FocusOption[] => {
  const processes = new Map<string, { name: string; start?: number }>();
  for (const bar of bars) {
    if (bar.processId === undefined) {
      continue;
    }
    const start = isSet(bar.plannedStart) ? bar.plannedStart : isSet(bar.start) ? bar.start : undefined;
    const known = processes.get(bar.processId);
    if (!known) {
      processes.set(bar.processId, { name: bar.processName ?? bar.processId, start });
    } else if (start !== undefined && (known.start === undefined || start < known.start)) {
      known.start = start;
    }
  }

  const entries = [...processes.entries()].sort(
    ([, a], [, b]) => (a.start ?? Infinity) - (b.start ?? Infinity) || a.name.localeCompare(b.name)
  );

  // Processes whose name and start time read the same get a running number.
  const labelCounts = new Map<string, number>();
  const options: FocusOption[] = entries.map(([id, process]) => {
    const base = process.start !== undefined ? `${process.name} (${formatTime(process.start)})` : process.name;
    const seen = (labelCounts.get(base) ?? 0) + 1;
    labelCounts.set(base, seen);
    return { value: processFocusKey(id), label: seen > 1 ? `${base} #${seen}` : base };
  });

  // "All of this name" entries go first: single processes can be focused by clicking a bar.
  const counts = new Map<string, number>();
  for (const [, process] of entries) {
    counts.set(process.name, (counts.get(process.name) ?? 0) + 1);
  }
  const allOptions: FocusOption[] = [];
  for (const [name, count] of counts) {
    if (count > 1) {
      allOptions.push({ value: nameFocusKey(name), label: `All: ${name}`, description: `${count} processes` });
    }
  }

  return [...allOptions, ...options];
};

/** Groups bars by step, preserving order, so a step can list all the rows it is drawn on. */
export const rowsByStep = (bars: Bar[]): Map<string, string[]> => {
  const result = new Map<string, string[]>();
  for (const bar of bars) {
    const rows = result.get(bar.stepKey);
    if (!rows) {
      result.set(bar.stepKey, [bar.rowKey]);
    } else if (!rows.includes(bar.rowKey)) {
      rows.push(bar.rowKey);
    }
  }
  return result;
};

/**
 * Assigns a colour from the palette to each distinct value, in order of first
 * appearance, cycling when there are more values than colours.
 */
export const assignColors = (values: string[], palette: string[]): Map<string, string> => {
  const result = new Map<string, string>();
  if (palette.length === 0) {
    return result;
  }
  for (const value of values) {
    if (!result.has(value)) {
      result.set(value, palette[result.size % palette.length]);
    }
  }
  return result;
};
