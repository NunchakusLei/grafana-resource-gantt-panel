import { dateTime, FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { GanttOptions } from '../types';
import { GanttPanel } from './GanttPanel';

const T0 = 1767600000000; // 2026-01-05 08:00 UTC
const MINUTE = 60_000;

const defaultOptions: GanttOptions = {
  labelFields: [],
  sortBy: 'startTime',
  sortOrder: 'asc',
  showYAxis: true,
  experiments: { enabled: false, lockToExtents: false, relativeXAxis: false },
};

const panelProps = (fields: Array<{ name: string; type: FieldType; values: unknown[] }>, options = {}) => {
  const timeRange = { from: dateTime(T0), to: dateTime(T0 + 60 * MINUTE), raw: { from: 'now-1h', to: 'now' } };
  const props = {
    id: 1,
    data: { series: fields.length ? [toDataFrame({ fields })] : [], state: LoadingState.Done, timeRange },
    timeRange,
    timeZone: 'utc',
    options: { ...defaultOptions, ...options },
    width: 800,
    height: 400,
    onChangeTimeRange: jest.fn(),
  } as unknown as PanelProps<GanttOptions>;

  return props;
};

const renderPanel = (fields: Array<{ name: string; type: FieldType; values: unknown[] }>, options = {}) =>
  render(<GanttPanel {...panelProps(fields, options)} />);

const taskFields = [
  { name: 'task', type: FieldType.string, values: ['A', 'B'] },
  { name: 'start', type: FieldType.time, values: [T0, T0 + 10 * MINUTE] },
  { name: 'end', type: FieldType.time, values: [T0 + 5 * MINUTE, T0 + 20 * MINUTE] },
];

describe('GanttPanel', () => {
  it('says there is no data when the query returns no frame', () => {
    renderPanel([]);
    expect(screen.getByTestId('gantt-no-data')).toHaveTextContent('No data');
    expect(screen.queryByTestId('gantt-wizard')).not.toBeInTheDocument();
  });

  it('says there is no data when the query returns no rows', () => {
    renderPanel([
      { name: 'task', type: FieldType.string, values: [] },
      { name: 'start', type: FieldType.time, values: [] },
      { name: 'end', type: FieldType.time, values: [] },
    ]);
    expect(screen.getByTestId('gantt-no-data')).toHaveTextContent('No data');
    expect(screen.queryByTestId('gantt-wizard')).not.toBeInTheDocument();
  });

  it('falls back to the first group when the selected group leaves the data', () => {
    const grouped = (groups: string[]) => [
      { name: 'task', type: FieldType.string, values: groups.map((g) => `Task ${g}`) },
      { name: 'start', type: FieldType.time, values: groups.map(() => T0) },
      { name: 'end', type: FieldType.time, values: groups.map(() => T0 + 5 * MINUTE) },
      { name: 'team', type: FieldType.string, values: groups },
    ];
    const { rerender } = renderPanel(grouped(['x', 'y']), { groupByField: 'team' });
    const select = screen.getByRole('combobox');
    fireEvent.click(select);
    fireEvent.change(select, { target: { value: 'y' } });
    fireEvent.keyDown(select, { key: 'Enter' });
    expect(select).toHaveValue('y');

    rerender(<GanttPanel {...panelProps(grouped(['x']), { groupByField: 'team' })} />);
    expect(screen.getAllByTestId('gantt-task')).toHaveLength(1);
    expect(screen.getByRole('combobox')).toHaveValue('x');
  });

  it('shows the help screen when a required field is missing', () => {
    renderPanel([
      { name: 'task', type: FieldType.string, values: ['A'] },
      { name: 'count', type: FieldType.number, values: [1] },
    ]);
    expect(screen.getByTestId('gantt-wizard')).toHaveTextContent('Step start time');
    expect(screen.queryByTestId('gantt-chart')).not.toBeInTheDocument();
  });

  it('guesses the text, start and end fields from their types', () => {
    renderPanel(taskFields);
    expect(screen.getAllByTestId('gantt-task')).toHaveLength(2);
  });

  it('accepts timestamps stored as text when the fields are set explicitly', () => {
    renderPanel(
      [
        { name: 'task', type: FieldType.string, values: ['A'] },
        { name: 'from', type: FieldType.string, values: ['2026-01-05T08:10:00Z'] },
        { name: 'until', type: FieldType.string, values: ['2026-01-05T08:20:00Z'] },
      ],
      { textField: 'task', startField: 'from', endField: 'until' }
    );
    expect(screen.getAllByTestId('gantt-task')).toHaveLength(1);
  });

  it('hides tasks outside the time range', () => {
    renderPanel([
      { name: 'task', type: FieldType.string, values: ['A', 'Later'] },
      { name: 'start', type: FieldType.time, values: [T0, T0 + 120 * MINUTE] },
      { name: 'end', type: FieldType.time, values: [T0 + 5 * MINUTE, T0 + 130 * MINUTE] },
    ]);
    expect(screen.getAllByTestId('gantt-task')).toHaveLength(1);
  });

  describe('with rows, planned times and processes', () => {
    const fields = [
      { name: 'step', type: FieldType.string, values: ['Mix', 'Mix', 'Cook'] },
      { name: 'step_id', type: FieldType.string, values: ['p1-1', 'p1-1', 'p1-2'] },
      { name: 'resource', type: FieldType.string, values: ['Machine 1', 'Robot', 'Machine 1'] },
      { name: 'process_id', type: FieldType.string, values: ['p1', 'p1', 'p1'] },
      { name: 'planned_start', type: FieldType.time, values: [T0, T0, T0 + 10 * MINUTE] },
      { name: 'planned_end', type: FieldType.time, values: [T0 + 5 * MINUTE, T0 + 5 * MINUTE, T0 + 20 * MINUTE] },
      { name: 'actual_start', type: FieldType.time, values: [T0 + MINUTE, T0 + MINUTE, null] },
      { name: 'actual_end', type: FieldType.time, values: [T0 + 8 * MINUTE, T0 + 8 * MINUTE, null] },
    ];
    const options = {
      textField: 'step',
      startField: 'actual_start',
      endField: 'actual_end',
      plannedStartField: 'planned_start',
      plannedEndField: 'planned_end',
      rowByField: 'resource',
      stepIdField: 'step_id',
      processIdField: 'process_id',
    };

    it('overlaid view draws planned outlines for all bars and filled bars for started ones', () => {
      renderPanel(fields, { ...options, viewMode: 'overlaid' });
      expect(screen.getAllByTestId('gantt-task')).toHaveLength(3);
      expect(screen.getAllByTestId('gantt-task-outline')).toHaveLength(3);
      expect(screen.getAllByTestId('gantt-task-solid')).toHaveLength(2);
    });

    it('actual view draws only started steps', () => {
      renderPanel(fields, { ...options, viewMode: 'actual' });
      expect(screen.getAllByTestId('gantt-task')).toHaveLength(2);
      expect(screen.queryByTestId('gantt-task-outline')).not.toBeInTheDocument();
    });

    it('planned view draws every step as an outline, dashed for steps that have not started', () => {
      renderPanel(fields, { ...options, viewMode: 'planned' });
      const outlines = screen.getAllByTestId('gantt-task-outline');
      expect(outlines).toHaveLength(3);
      expect(screen.queryByTestId('gantt-task-solid')).not.toBeInTheDocument();
      // Mix (two resources) has started; Cook has not.
      expect(outlines.filter((rect) => rect.getAttribute('stroke-dasharray'))).toHaveLength(1);
    });

    it('overlaid view dashes only the outlines of steps that have not started', () => {
      renderPanel(fields, { ...options, viewMode: 'overlaid' });
      const dashed = screen
        .getAllByTestId('gantt-task-outline')
        .filter((rect) => rect.getAttribute('stroke-dasharray'));
      expect(dashed).toHaveLength(1);
    });

    it('shows the view selector and the focus selector', () => {
      renderPanel(fields, options);
      expect(screen.getByTestId('gantt-view-select')).toBeInTheDocument();
      expect(screen.getByTestId('gantt-focus-select')).toBeInTheDocument();
    });
  });

  describe('color options', () => {
    const fields = [
      ...taskFields,
      { name: 'team', type: FieldType.string, values: ['Red team', 'Blue team'] },
      { name: 'step_type', type: FieldType.string, values: ['Cook', 'Cook'] },
    ];

    const fills = () => screen.getAllByTestId('gantt-task-solid').map((rect) => rect.getAttribute('fill'));

    it('offers the configured fields and shows a legend for the current one', () => {
      renderPanel(fields, { colorByField: 'team', colorByChoices: ['step_type'], autoColors: true });
      expect(screen.getByTestId('gantt-color-select')).toBeInTheDocument();
      expect(screen.getByTestId('gantt-legend')).toHaveTextContent('Blue team');
      expect(screen.getByTestId('gantt-legend')).toHaveTextContent('Red team');
      // Two teams, two colours.
      expect(new Set(fills()).size).toBe(2);
    });

    it('shows no selector or legend when only one field is available', () => {
      renderPanel(fields, { colorByField: 'team', autoColors: true });
      expect(screen.queryByTestId('gantt-color-select')).not.toBeInTheDocument();
    });
  });

  it('shows no toolbar without the new options', () => {
    renderPanel(taskFields);
    expect(screen.queryByTestId('gantt-view-select')).not.toBeInTheDocument();
    expect(screen.queryByTestId('gantt-focus-select')).not.toBeInTheDocument();
    expect(screen.queryByTestId('gantt-color-select')).not.toBeInTheDocument();
  });
});
