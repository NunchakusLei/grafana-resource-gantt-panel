import { css } from '@emotion/css';
import {
  AbsoluteTimeRange,
  dateTimeFormat,
  Field,
  FieldType,
  formattedValueToString,
  GrafanaTheme2,
  TimeRange,
} from '@grafana/data';
import { TimeZone } from '@grafana/schema';
import { Combobox, RadioButtonGroup, Toggletip, useStyles2, useTheme2 } from '@grafana/ui';
import { max } from 'd3-array';
import { axisBottom, axisLeft } from 'd3-axis';
import { scaleBand, scaleLinear, scaleTime } from 'd3-scale';
import { select } from 'd3-selection';
import humanizeDuration from 'humanize-duration';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ColorMapping, Experiments, SortBy, SortOrder } from '../types';
import { labelColor } from '../utils/helpers';
import { measureTextWidth } from '../utils/measureText';
import {
  assignColors,
  Bar,
  BarLayout,
  FocusMode,
  focusOptions,
  isFocused,
  layoutBar,
  layoutExtent,
  overlaps,
  processFocusKey,
  rowsByStep,
  Segment,
  ViewMode,
} from '../utils/model';
import { tickTimeFormat } from '../utils/time';
import { MenuGroup } from './ContextMenu';
import { GanttTask, Rect, TASK_LABEL_FONT_SIZE } from './GanttTask';
import { TaskTooltip } from './TaskTooltip';

type Point = {
  x: number;
  y: number;
};

interface Props {
  textField: Field<string>;
  startField: Field<number>;
  endField: Field<number>;
  colorByField: Field;
  /** Fields offered in the Color by selector on the panel. */
  colorChoiceFields: Field[];
  groupByField?: Field;
  labelFields: Array<Field | undefined>;

  rowByField?: Field;
  stepIdField?: Field;
  plannedStartField?: Field<number>;
  plannedEndField?: Field<number>;
  processIdField?: Field;
  processNameField?: Field;
  viewMode: ViewMode;
  focusMode: FocusMode;
  autoColors: boolean;

  width: number;
  height: number;

  timeRange: TimeRange;
  timeZone: TimeZone;
  onChangeTimeRange: (timeRange: AbsoluteTimeRange) => void;

  sortBy: SortBy;
  sortOrder: SortOrder;
  colors?: ColorMapping[];

  showYAxis: boolean;

  experiments?: Experiments;
}

const AXIS_FONT_SIZE = 12;
const GROUP_SELECT_HEIGHT = 40;
const TOOLBAR_HEIGHT = 40;

const VIEW_OPTIONS: Array<{ label: string; value: ViewMode }> = [
  { label: 'Planned', value: 'planned' },
  { label: 'Plan aligned', value: 'plannedAligned' },
  { label: 'Actual', value: 'actual' },
  { label: 'Overlaid', value: 'overlaid' },
];

/** A readable name for a field: its display name, or its name with separators as spaces. */
const fieldLabel = (field: Field): string => {
  if (field.config.displayName) {
    return field.config.displayName;
  }
  const words = field.name.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Reads a cell as text, or undefined when it is empty. */
const textAt = (field: Field | undefined, index: number): string | undefined => {
  const value = field?.values[index];
  return value === undefined || value === null || value === '' ? undefined : String(value);
};

/** Reads a cell as a timestamp, or undefined when it is empty. */
const timeAt = (field: Field<number> | undefined, index: number): number | undefined => {
  const value = field?.values[index];
  return typeof value === 'number' && !Number.isNaN(value) && value !== 0 ? value : undefined;
};

export const GanttChart = ({
  textField,
  startField,
  endField,
  colorByField: defaultColorByField,
  colorChoiceFields,
  groupByField,
  labelFields,
  rowByField,
  stepIdField,
  plannedStartField,
  plannedEndField,
  processIdField,
  processNameField,
  viewMode,
  focusMode,
  autoColors,
  width,
  height,
  timeRange,
  timeZone,
  onChangeTimeRange,
  experiments,
  sortBy,
  sortOrder,
  colors,
  showYAxis,
}: Props) => {
  const theme = useTheme2();
  const styles = useStyles2(getStyles);

  const svgRef = useRef<SVGSVGElement>(null);

  // The time used as the end of steps that have started but not ended.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Legacy group-by dropdown.
  const [group, setGroup] = useState<string>();

  // The view picked on the panel. It applies until the default view option changes.
  const [viewPick, setViewPick] = useState<{ base: ViewMode; value: ViewMode }>();

  // The focused process, as a focus key.
  const [focusPick, setFocusPick] = useState<string>();

  // The colour-by field picked on the panel, by name.
  const [colorPick, setColorPick] = useState<string>();

  // The step under the mouse, so its bars on other rows can be highlighted.
  const [hoveredStep, setHoveredStep] = useState<string>();

  // Zoom state
  const [dragging, setDragging] = useState(false);
  const [isMouseDown, setMouseDown] = useState(false);
  const [coordinates, setCoordinates] = useState<Point>({ x: 0, y: 0 });
  const [origin, setOrigin] = useState<Point>({ x: 0, y: 0 });
  // Set when a drag just ended, so the click that follows does not clear the focus.
  const justDragged = useRef(false);

  // coordClientToViewbox converts a client coordinate to a coordinate inside
  // the SVG's viewbox. We need this to translate the mouse cursor position into
  // corresponding timestamp.
  const coordClientToViewbox = (pt: Point): Point | undefined => {
    if (svgRef.current) {
      const matrix = svgRef.current.getScreenCTM();

      if (matrix) {
        const clientPoint = svgRef.current.createSVGPoint();

        clientPoint.x = pt.x;
        clientPoint.y = pt.y;

        return clientPoint.matrixTransform(matrix.inverse());
      }
    }
    return undefined;
  };

  // The fields offered for colouring: the default first, then the configured choices.
  const colorFields = [defaultColorByField, ...colorChoiceFields.filter((f) => f.name !== defaultColorByField.name)];
  const colorByField = colorFields.find((f) => f.name === colorPick) ?? defaultColorByField;
  const hasColorChoice = colorFields.length > 1;

  const hasPlan = Boolean(plannedStartField && plannedEndField);
  const hasRows = Boolean(rowByField);
  const hasFocus = Boolean(processIdField);
  const view: ViewMode | undefined = hasPlan
    ? viewPick && viewPick.base === viewMode
      ? viewPick.value
      : viewMode
    : undefined;

  // Group row indexes by the value in the groupBy field.
  const groups: { [value: string]: number[] } = {};
  if (groupByField) {
    groupByField.values.forEach((value, idx) => {
      if (!groups[value]) {
        groups[value] = [];
      }
      groups[value].push(idx);
    });
  }

  const selectableGroups = Object.keys(groups).map((group) => ({
    label: group,
    value: group,
  }));

  // A selected group can leave the data, for example when a dashboard variable
  // changes the query. Fall back to the first group then.
  const firstGroup = selectableGroups.length > 0 ? selectableGroups[0].value : undefined;
  const currentGroup = group !== undefined && Object.hasOwn(groups, group) ? group : firstGroup;

  const experimentsEnabled = Boolean(experiments?.enabled);
  const lockToExtents = experimentsEnabled && Boolean(experiments?.lockToExtents);
  const relativeXAxis = experimentsEnabled && Boolean(experiments?.relativeXAxis);

  const absoluteMode = experimentsEnabled ? !lockToExtents : currentGroup === undefined;

  const indexes = currentGroup !== undefined ? groups[currentGroup] : textField.values.map((_, idx) => idx);

  // One bar per data row. A step that uses several resources arrives as
  // several rows with the same step id.
  const allBars: Bar[] = indexes.map((index) => {
    const label = String(textField.values[index]);
    const processId = textAt(processIdField, index);
    return {
      index,
      label,
      rowKey: hasRows ? (textAt(rowByField, index) ?? '') : label,
      stepKey: textAt(stepIdField, index) ?? `row-${index}`,
      processId,
      processName: textAt(processNameField, index) ?? processId,
      start: timeAt(startField, index),
      end: timeAt(endField, index),
      plannedStart: timeAt(plannedStartField, index),
      plannedEnd: timeAt(plannedEndField, index),
    };
  });

  const from = timeRange.from.valueOf();
  const to = timeRange.to.valueOf();

  const formatTime = (time: number) => startField.display!(time).text;
  const formatClock = (time: number) => dateTimeFormat(time, { format: 'HH:mm', timeZone });

  const focusChoices = hasFocus ? focusOptions(allBars, formatClock) : [];
  // Ignore a focus that no longer exists in the data.
  const focusKey = focusChoices.some((option) => option.value === focusPick) ? focusPick : undefined;

  // Lay out each bar for the current view and drop the ones that draw nothing
  // or are outside the selected time interval.
  const visibleBars: Array<{ bar: Bar; layout: BarLayout; extent: Segment }> = [];
  for (const bar of allBars) {
    const layout = layoutBar(bar, view, now);
    const extent = layoutExtent(layout);
    // If Lock to extents is enabled, all tasks should be visible.
    if (extent && (lockToExtents || overlaps(extent, from, to))) {
      visibleBars.push({ bar, layout, extent });
    }
  }

  const sortedBars = [...visibleBars].sort((a, b) => {
    const [i, j] = sortOrder === 'asc' ? [a, b] : [b, a];

    switch (sortBy) {
      case 'text':
        return hasRows
          ? i.bar.rowKey.localeCompare(j.bar.rowKey, undefined, { numeric: true })
          : i.bar.label.localeCompare(j.bar.label);
      case 'startTime':
        return (i.extent.start ?? 0) - (j.extent.start ?? 0);
      default:
        return i.bar.index - j.bar.index;
    }
  });

  // Bars outside the focused process stay in the row list so rows do not jump
  // around when the focus changes.
  const drawnBars = sortedBars.filter(({ bar }) => focusMode !== 'hide' || isFocused(bar, focusKey));

  const stepRows = rowsByStep(sortedBars.map(({ bar }) => bar));

  const axisFont = `${AXIS_FONT_SIZE}px ${theme.typography.fontFamily}`;
  const labelFont = `${TASK_LABEL_FONT_SIZE}px ${theme.typography.fontFamily}`;

  const rowLabels = [...new Set(sortedBars.map(({ bar }) => bar.rowKey))];
  const widestLabel = max(rowLabels.map((label) => measureTextWidth(label, axisFont))) ?? 0;

  const showToolbar = hasFocus || hasPlan || hasColorChoice;
  const toolbarHeight = showToolbar ? TOOLBAR_HEIGHT : 0;
  const groupSelectHeight = selectableGroups.length > 0 ? GROUP_SELECT_HEIGHT : 0;
  const svgHeight = Math.max(height - toolbarHeight - groupSelectHeight, 0);

  const padding = {
    // 10px margin plus the axis tick (6px) and its gap to the label (3px).
    left: 10 + (showYAxis ? Math.ceil(widestLabel) + 9 : 0),
    top: 0,
    bottom: 30,
    right: 10,
  };

  const chartWidth = Math.max(width - padding.left - padding.right, 0);
  const chartHeight = Math.max(svgHeight - padding.top - padding.bottom, 0);

  // Find the time range based on the earliest start time and the latest end time.
  const starts = sortedBars.map(({ extent }) => extent.start).filter((v): v is number => v !== undefined);
  const ends = sortedBars.map(({ extent }) => extent.end).filter((v): v is number => v !== undefined);
  const timeExtents: [number, number] = [
    starts.length > 0 ? Math.min(...starts) : from,
    ends.length > 0 ? Math.max(...ends) : to,
  ];

  // Scale for converting from time to pixel.
  const getExtents = (): [Date, Date] => {
    const useExtents = experimentsEnabled ? lockToExtents : Boolean(groupByField);
    return useExtents ? [new Date(timeExtents[0]), new Date(timeExtents[1])] : [new Date(from), new Date(to)];
  };

  const scaleX = scaleTime().domain(getExtents()).range([0, chartWidth]);

  // Scale for converting from pixel to time. Used for the zoom window.
  const invertedScaleX = scaleLinear().domain([0, chartWidth]).range([from, to]);

  // Limit bar height to 25% of chartHeight.
  const barHeightLimit = 0.25;
  const scalePadding = Math.max((1 - barHeightLimit * rowLabels.length) / (1 + barHeightLimit), 0);

  const scaleY = scaleBand().domain(rowLabels).range([0, chartHeight]).padding(scalePadding);
  const axisX = axisBottom<Date>(scaleX).tickFormat((d) => {
    if (relativeXAxis) {
      const duration = d.valueOf() - timeExtents[0];
      if (duration < 0) {
        return '';
      }
      return humanizeDuration(duration, { largest: 1 });
    }

    const range = scaleX.domain();
    const format = tickTimeFormat(scaleX.ticks().length, range[0].valueOf(), range[1].valueOf());
    return dateTimeFormat(d.valueOf(), { format, timeZone });
  });

  const axisY = axisLeft(scaleY);

  const zoomWindow = {
    x: origin.x + (coordinates.x - origin.x < 0 ? coordinates.x - origin.x : 0),
    y: 0,
    width: Math.abs(coordinates.x - origin.x),
    height: svgHeight - padding.bottom,
  };

  const barPadding = 2;
  const taskBarHeight = scaleY.bandwidth() - barPadding;
  const tooManyRows = rowLabels.length > 0 && taskBarHeight < 5;

  // Converts a time span to a rectangle inside the chart area. An open side
  // extends to the chart edge.
  const toRect = (segment: Segment | undefined): Rect | undefined => {
    if (!segment) {
      return undefined;
    }
    const x1 = segment.start !== undefined ? Math.max(scaleX(new Date(segment.start)), 0) : 0;
    const x2 = segment.end !== undefined ? Math.min(scaleX(new Date(segment.end)), chartWidth) : chartWidth;
    return { x: x1 + padding.left, width: Math.max(x2 - x1 - 2, 1) };
  };

  // Colours for text values without a colour mapping, when automatic colours are on.
  const autoColorMap =
    autoColors && colorByField.type !== FieldType.number
      ? assignColors(
          colorByField.values.map((value) => String(value)),
          theme.visualization.palette
        )
      : undefined;

  const colorOf = (index: number): string => {
    if (colorByField.type === FieldType.number) {
      return colorByField.display!(colorByField.values[index]).color ?? theme.visualization.getColorByName('green');
    }
    const value = String(colorByField.values[index]);
    const mapped = (colors ?? []).some((mapping) => mapping.text === value);
    const auto = autoColorMap?.get(value);
    return !mapped && auto ? theme.visualization.getColorByName(auto) : labelColor(value, theme, colors);
  };

  // Legend for text colours: the values on the visible bars, in row order.
  // Process ids are shown with the same labels as the focus selector.
  const processLabels = new Map(focusChoices.map((option) => [option.value, option.label]));
  const legend: Array<{ value: string; label: string; color: string }> = [];
  if (hasColorChoice && colorByField.type !== FieldType.number) {
    const seen = new Set<string>();
    for (const { bar } of sortedBars) {
      const value = String(colorByField.values[bar.index]);
      if (!seen.has(value)) {
        seen.add(value);
        const label =
          colorByField.name === processIdField?.name ? (processLabels.get(processFocusKey(value)) ?? value) : value;
        legend.push({ value, label, color: colorOf(bar.index) });
      }
    }
    legend.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  }

  const toolbar = showToolbar && (
    <div className={styles.toolbar} style={{ height: TOOLBAR_HEIGHT }}>
      {hasFocus && (
        <div className={styles.focusSelect} data-testid="gantt-focus-select">
          <Combobox
            options={focusChoices}
            value={focusKey ?? null}
            placeholder="Focus on a process"
            isClearable
            onChange={(option) => setFocusPick(option?.value)}
          />
        </div>
      )}
      {hasColorChoice && (
        <div className={styles.colorSelect} data-testid="gantt-color-select">
          <Combobox
            options={colorFields.map((f) => ({ value: f.name, label: `Color: ${fieldLabel(f)}` }))}
            value={colorByField.name}
            onChange={(option) => setColorPick(option.value)}
          />
        </div>
      )}
      <Legend items={legend} width={width} />
      {hasPlan && view && (
        <div className={styles.viewSelect} data-testid="gantt-view-select">
          <RadioButtonGroup
            size="sm"
            options={VIEW_OPTIONS}
            value={view}
            onChange={(value) => setViewPick({ base: viewMode, value })}
          />
        </div>
      )}
    </div>
  );

  if (tooManyRows) {
    return (
      <div>
        {toolbar}
        <div className={styles.message} style={{ width, height: height - toolbarHeight }}>
          <p>
            Too many rows to visualize properly. <br />
            Update the query to return fewer rows or increase the height of the panel.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {toolbar}
      <svg
        ref={svgRef}
        className={styles.svg}
        width={width}
        height={svgHeight}
        xmlns="http://www.w3.org/2000/svg"
        data-testid="gantt-chart"
        onMouseDown={(e) => {
          setMouseDown(true);

          const coord = coordClientToViewbox({ x: e.clientX, y: e.clientY });

          if (coord) {
            setOrigin(coord);
          }
        }}
        onMouseMove={(e) => {
          const coord = coordClientToViewbox({ x: e.clientX, y: e.clientY });

          if (coord) {
            setCoordinates(coord);

            if (isMouseDown && absoluteMode) {
              const distance = Math.sqrt(Math.pow(origin.x - coord.x, 2) + Math.pow(origin.y - coord.y, 2));
              if (distance > 5) {
                setDragging(true);
              }
            }
          }
        }}
        onMouseUp={() => {
          setMouseDown(false);

          if (dragging && absoluteMode) {
            // onChangeTimeRange updates the time interval for the dashboard.
            onChangeTimeRange({
              from: invertedScaleX(zoomWindow.x - padding.left),
              to: invertedScaleX(zoomWindow.x + zoomWindow.width - padding.left),
            });

            setDragging(false);
            justDragged.current = true;
          }
        }}
        onMouseLeave={() => {
          setMouseDown(false);
          setDragging(false);
        }}
        onClick={() => {
          // A click on the empty chart clears the focus. Clicks on bars do not reach here.
          if (justDragged.current) {
            justDragged.current = false;
            return;
          }
          setFocusPick(undefined);
        }}
      >
        {/* Task bars */}
        <g>
          {drawnBars.map(({ bar, layout }) => {
            const i = bar.index;
            const solid = toRect(layout.solid);
            const outline = toRect(layout.outline);
            const fillColor = colorOf(i);
            const focused = isFocused(bar, focusKey);

            // In row mode the step name is drawn on the bar when it fits.
            const labelRect = solid ?? outline;
            const showLabel =
              hasRows && labelRect !== undefined && measureTextWidth(bar.label, labelFont) + 8 <= labelRect.width;

            const badges = labelFields
              .filter((field): field is Field => field !== undefined)
              .filter((field) => field.values[i] !== undefined && field.values[i] !== null)
              .map((field) =>
                field.display ? formattedValueToString(field.display(field.values[i])) : String(field.values[i])
              );

            const tooltip = (
              <TaskTooltip
                label={bar.label}
                processName={bar.processName}
                resources={hasRows ? stepRows.get(bar.stepKey) : undefined}
                hasPlan={hasPlan}
                start={bar.start}
                end={bar.end}
                plannedStart={bar.plannedStart}
                plannedEnd={bar.plannedEnd}
                now={now}
                formatTime={formatTime}
                badges={badges}
              />
            );

            const links = textField.getLinks ? textField.getLinks({ valueRowIndex: i }) : [];
            const ownFocusKey = bar.processId !== undefined ? processFocusKey(bar.processId) : undefined;
            const toggleFocus = ownFocusKey
              ? () => setFocusPick(focusKey === ownFocusKey ? undefined : ownFocusKey)
              : undefined;

            const menuGroups: MenuGroup[] = [
              {
                label: 'Data links',
                items: links.map((link) => ({
                  label: link.title,
                  ariaLabel: link.title,
                  url: link.href,
                  target: link.target,
                  icon: link.target === '_self' ? 'link' : 'external-link-alt',
                  onClick: link.onClick,
                })),
              },
            ];
            // With data links the click opens the menu, so focusing is offered there too.
            if (links.length > 0 && toggleFocus) {
              menuGroups.push({
                label: 'Process',
                items: [
                  {
                    label: focusKey === ownFocusKey ? 'Clear focus' : `Focus on ${bar.processName}`,
                    icon: 'eye',
                    onClick: toggleFocus,
                  },
                ],
              });
            }

            return (
              <GanttTask
                key={i}
                y={scaleY(bar.rowKey) ?? 0}
                height={taskBarHeight}
                solid={solid}
                outline={outline}
                dashed={bar.start === undefined}
                color={fillColor}
                label={showLabel ? bar.label : undefined}
                labelColor={solid ? theme.colors.getContrastText(fillColor) : theme.colors.text.primary}
                dimmed={!focused}
                highlighted={hasRows && hoveredStep === bar.stepKey}
                tooltip={tooltip}
                menuGroups={menuGroups}
                onActivate={toggleFocus}
                onHoverChange={(hovered) => setHoveredStep(hovered ? bar.stepKey : undefined)}
              />
            );
          })}
        </g>

        {/* Zoom window */}
        {absoluteMode && dragging && (
          <rect fill={theme.colors.text.primary} opacity={0.1} pointerEvents="none" {...zoomWindow} />
        )}

        {/* X-axis */}
        <g
          transform={`translate(${padding.left}, ${svgHeight - (padding.top + padding.bottom)})`}
          ref={(node) => {
            if (node) {
              select(node).call(axisX);
            }
          }}
          className={styles.axis}
        />

        {/* Y-axis */}
        {showYAxis && (
          <g
            transform={`translate(${padding.left}, 0)`}
            ref={(node) => {
              if (node) {
                select(node).call(axisY);
              }
            }}
            className={styles.axis}
          />
        )}
      </svg>
      {selectableGroups.length > 0 ? (
        <div className={styles.groupSelect}>
          <Combobox
            options={selectableGroups}
            value={currentGroup ?? null}
            onChange={(option) => setGroup(option.value)}
          />
        </div>
      ) : null}
    </div>
  );
};

interface LegendItem {
  value: string;
  label: string;
  color: string;
}

/**
 * One line of legend entries. Entries that do not fit wrap out of sight and are
 * counted in a "+N more" button that lists them all.
 */
const Legend = ({ items, width }: { items: LegendItem[]; width: number }) => {
  const styles = useStyles2(getStyles);
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(0);
  const itemsKey = items.map((item) => item.label).join('\n');

  // Measured again when the entries, the panel width or the button itself change.
  useLayoutEffect(() => {
    const entries = Array.from(ref.current?.children ?? []) as HTMLElement[];
    const firstLine = entries[0]?.offsetTop ?? 0;
    setHidden(entries.filter((entry) => entry.offsetTop > firstLine).length);
  }, [itemsKey, width, hidden]);

  const entry = (item: LegendItem) => (
    <span key={item.value} className={styles.legendItem} title={item.label}>
      <span className={styles.legendSwatch} style={{ backgroundColor: item.color }} />
      {item.label}
    </span>
  );

  return (
    <>
      <div className={styles.legend} data-testid="gantt-legend" ref={ref}>
        {items.map(entry)}
      </div>
      {hidden > 0 && (
        <Toggletip
          placement="bottom-end"
          content={
            <div className={styles.legendList} data-testid="gantt-legend-all">
              {items.map(entry)}
            </div>
          }
        >
          <button type="button" className={styles.legendMore} data-testid="gantt-legend-more">
            +{hidden} more
          </button>
        </Toggletip>
      )}
    </>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  svg: css({
    display: 'block',
    userSelect: 'none',
  }),
  axis: css({
    fontFamily: theme.typography.fontFamily,
    fontSize: AXIS_FONT_SIZE,
    color: theme.colors.text.primary,
  }),
  toolbar: css({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(0, 1),
  }),
  // The selectors give way before the view buttons do when the panel is narrow.
  focusSelect: css({
    flex: '0 1 240px',
    minWidth: 100,
  }),
  colorSelect: css({
    flex: '0 1 200px',
    minWidth: 100,
  }),
  viewSelect: css({
    flexShrink: 0,
  }),
  // One line of legend entries; those that do not fit wrap out of sight and
  // are counted in the "+N more" button, which lists them all.
  legend: css({
    flex: 1,
    minWidth: 0,
    height: theme.spacing(3),
    lineHeight: theme.spacing(3),
    overflow: 'hidden',
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: theme.spacing(1.5),
    fontSize: theme.typography.bodySmall.fontSize,
    color: theme.colors.text.secondary,
  }),
  legendItem: css({
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    whiteSpace: 'nowrap',
  }),
  legendMore: css({
    flexShrink: 0,
    padding: theme.spacing(0, 0.5),
    border: 'none',
    background: 'none',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    fontSize: theme.typography.bodySmall.fontSize,
    color: theme.colors.text.link,
  }),
  legendList: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    maxHeight: 320,
    overflowY: 'auto',
    fontSize: theme.typography.bodySmall.fontSize,
  }),
  legendSwatch: css({
    width: 10,
    height: 10,
    borderRadius: 2,
    flexShrink: 0,
  }),
  groupSelect: css({
    height: GROUP_SELECT_HEIGHT,
    display: 'flex',
    alignItems: 'center',
  }),
  message: css({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    color: theme.colors.text.secondary,
  }),
});
