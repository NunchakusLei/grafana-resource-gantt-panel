import {
  assignColors,
  Bar,
  focusOptions,
  isFocused,
  layoutBar,
  layoutExtent,
  nameFocusKey,
  overlaps,
  processFocusKey,
  rowsByStep,
} from './model';

const bar = (overrides: Partial<Bar> = {}): Bar => ({
  index: 0,
  label: 'Step',
  rowKey: 'Row',
  stepKey: 's1',
  ...overrides,
});

const NOW = 10_000;

describe('layoutBar', () => {
  describe('without planned times', () => {
    it('draws one filled bar from start to end', () => {
      expect(layoutBar(bar({ start: 100, end: 200 }), undefined, NOW)).toEqual({ solid: { start: 100, end: 200 } });
    });

    it('leaves a missing side open so it extends to the chart edge', () => {
      expect(layoutBar(bar({ start: 100 }), undefined, NOW)).toEqual({ solid: { start: 100, end: undefined } });
      expect(layoutBar(bar({ end: 200 }), undefined, NOW)).toEqual({ solid: { start: undefined, end: 200 } });
    });
  });

  const step = bar({ plannedStart: 1000, plannedEnd: 1500, start: 1200, end: 1900 });

  it('planned view draws only the plan, outlined, at its planned times', () => {
    expect(layoutBar(step, 'planned', NOW)).toEqual({ outline: { start: 1000, end: 1500 } });
  });

  it('aligned plan view draws only the plan, anchored at the actual start', () => {
    expect(layoutBar(step, 'plannedAligned', NOW)).toEqual({ outline: { start: 1200, end: 1700 } });
  });

  it('aligned plan view keeps the planned times for a step that has not started', () => {
    expect(layoutBar(bar({ plannedStart: 1000, plannedEnd: 1500 }), 'plannedAligned', NOW)).toEqual({
      outline: { start: 1000, end: 1500 },
    });
  });

  it('aligned plan view draws nothing for a started step without a plan', () => {
    expect(layoutBar(bar({ start: 1200, end: 1900 }), 'plannedAligned', NOW)).toEqual({ outline: undefined });
  });

  it('actual view draws only the execution at its actual times', () => {
    expect(layoutBar(step, 'actual', NOW)).toEqual({ solid: { start: 1200, end: 1900 } });
  });

  it('actual view draws nothing for a step that has not started', () => {
    expect(layoutBar(bar({ plannedStart: 1000, plannedEnd: 1500 }), 'actual', NOW)).toEqual({ solid: undefined });
  });

  it('overlaid view anchors the planned bar at the actual start and keeps the planned duration', () => {
    // Planned duration is 500, so the outline runs from the actual start 1200 to 1700.
    expect(layoutBar(step, 'overlaid', NOW)).toEqual({
      solid: { start: 1200, end: 1900 },
      outline: { start: 1200, end: 1700 },
    });
  });

  it('overlaid view shows only the outline at planned times for a step that has not started', () => {
    expect(layoutBar(bar({ plannedStart: 1000, plannedEnd: 1500 }), 'overlaid', NOW)).toEqual({
      outline: { start: 1000, end: 1500 },
    });
  });

  it('draws a started step with no end up to now', () => {
    const running = bar({ plannedStart: 1000, plannedEnd: 1500, start: 1200 });
    expect(layoutBar(running, 'actual', NOW).solid).toEqual({ start: 1200, end: NOW });
    expect(layoutBar(running, 'overlaid', NOW)).toEqual({
      solid: { start: 1200, end: NOW },
      outline: { start: 1200, end: 1700 },
    });
  });

  it('never ends a running step before it starts when now is earlier', () => {
    const future = bar({ start: 20_000 });
    expect(layoutBar(future, 'actual', NOW).solid).toEqual({ start: 20_000, end: 20_000 });
  });

  it('overlaid view shows only the actual bar when the step has no plan', () => {
    expect(layoutBar(bar({ start: 1200, end: 1900 }), 'overlaid', NOW)).toEqual({
      solid: { start: 1200, end: 1900 },
      outline: undefined,
    });
  });
});

describe('layoutExtent', () => {
  it('covers both segments', () => {
    expect(layoutExtent({ solid: { start: 1200, end: 1900 }, outline: { start: 1200, end: 1700 } })).toEqual({
      start: 1200,
      end: 1900,
    });
  });

  it('is open on a side where any segment is open', () => {
    expect(layoutExtent({ solid: { start: 100, end: undefined } })).toEqual({ start: 100, end: undefined });
  });

  it('is undefined when nothing is drawn', () => {
    expect(layoutExtent({})).toBeUndefined();
  });
});

describe('overlaps', () => {
  it('is true for spans that touch the range', () => {
    expect(overlaps({ start: 0, end: 100 }, 100, 200)).toBe(true);
    expect(overlaps({ start: 50, end: 500 }, 100, 200)).toBe(true);
  });

  it('is false for spans outside the range', () => {
    expect(overlaps({ start: 0, end: 99 }, 100, 200)).toBe(false);
    expect(overlaps({ start: 201, end: 300 }, 100, 200)).toBe(false);
  });

  it('treats open sides as unbounded', () => {
    expect(overlaps({ start: 0, end: undefined }, 100, 200)).toBe(true);
    expect(overlaps({ start: 300, end: undefined }, 100, 200)).toBe(false);
  });
});

describe('focus', () => {
  const shelf1 = bar({ processId: 'a', processName: 'Bookshelf', plannedStart: 2000 });
  const shelf2 = bar({ processId: 'b', processName: 'Bookshelf', plannedStart: 1000 });
  const desk = bar({ processId: 'c', processName: 'Desk', plannedStart: 3000 });

  it('focuses everything when there is no focus', () => {
    expect(isFocused(shelf1, undefined)).toBe(true);
  });

  it('focuses one process by id', () => {
    expect(isFocused(shelf1, processFocusKey('a'))).toBe(true);
    expect(isFocused(shelf2, processFocusKey('a'))).toBe(false);
  });

  it('focuses every process with the same name', () => {
    expect(isFocused(shelf1, nameFocusKey('Bookshelf'))).toBe(true);
    expect(isFocused(shelf2, nameFocusKey('Bookshelf'))).toBe(true);
    expect(isFocused(desk, nameFocusKey('Bookshelf'))).toBe(false);
  });

  it('lists an "all" entry for repeated names first, then processes by start time', () => {
    const options = focusOptions([shelf1, shelf2, desk, { ...shelf1, plannedStart: 2500 }], (t) => `t${t}`);
    expect(options).toEqual([
      { value: 'name:Bookshelf', label: 'All: Bookshelf', description: '2 processes' },
      { value: 'id:b', label: 'Bookshelf (t1000)' },
      { value: 'id:a', label: 'Bookshelf (t2000)' },
      { value: 'id:c', label: 'Desk (t3000)' },
    ]);
  });

  it('numbers processes whose name and start time read the same', () => {
    const options = focusOptions([shelf1, shelf2], () => '17:00');
    expect(options.map((option) => option.label)).toEqual([
      'All: Bookshelf',
      'Bookshelf (17:00)',
      'Bookshelf (17:00) #2',
    ]);
  });

  it('ignores bars without a process', () => {
    expect(focusOptions([bar()], String)).toEqual([]);
  });
});

describe('rowsByStep', () => {
  it('collects the rows each step is drawn on', () => {
    const bars = [
      bar({ stepKey: 's1', rowKey: 'Machine 1' }),
      bar({ stepKey: 's1', rowKey: 'Robot' }),
      bar({ stepKey: 's2', rowKey: 'Robot' }),
      bar({ stepKey: 's1', rowKey: 'Robot' }),
    ];
    expect(rowsByStep(bars)).toEqual(
      new Map([
        ['s1', ['Machine 1', 'Robot']],
        ['s2', ['Robot']],
      ])
    );
  });
});

describe('assignColors', () => {
  it('gives each distinct value the next palette colour and cycles', () => {
    expect(assignColors(['a', 'b', 'a', 'c'], ['red', 'blue'])).toEqual(
      new Map([
        ['a', 'red'],
        ['b', 'blue'],
        ['c', 'red'],
      ])
    );
  });

  it('returns nothing for an empty palette', () => {
    expect(assignColors(['a'], [])).toEqual(new Map());
  });
});
