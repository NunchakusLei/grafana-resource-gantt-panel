import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import React, { useState } from 'react';
import { ContextMenu, MenuGroup } from './ContextMenu';
import { Tooltip } from './Tooltip';

export interface Rect {
  x: number;
  width: number;
}

interface Props {
  /** Top of the row band and its height. */
  y: number;
  height: number;
  /** The filled bar, if the view draws one. */
  solid?: Rect;
  /** The outlined bar that stands for the plan, if the view draws one. */
  outline?: Rect;
  /** Draw the outline dashed, to mark a step that has not started. */
  dashed?: boolean;
  color: string;
  /** Text drawn on the bar. Omitted when it does not fit. */
  label?: string;
  labelColor?: string;
  /** Drawn faded because it is outside the focused process. */
  dimmed?: boolean;
  /** Drawn emphasised because the same step is hovered on another row. */
  highlighted?: boolean;
  tooltip: React.ReactNode;
  /** Groups shown in the click menu. Groups without items are skipped. */
  menuGroups: MenuGroup[];
  /** Called on click when there is no menu to show. If unset, an empty menu with the tooltip is shown. */
  onActivate?: () => void;
  onHoverChange?: (hovered: boolean) => void;
}

const LABEL_FONT_SIZE = 11;

/** One step on one row: its bars, a hover tooltip and a click menu. */
export const GanttTask = ({
  y,
  height,
  solid,
  outline,
  dashed,
  color,
  label,
  labelColor,
  dimmed,
  highlighted,
  tooltip,
  menuGroups,
  onActivate,
  onHoverChange,
}: Props) => {
  const styles = useStyles2(getStyles);

  const [hoverPos, setHoverPos] = useState<{ x: number; y: number }>();
  const [menuPos, setMenuPos] = useState<{ x: number; y: number }>();

  const groups = menuGroups.filter((group) => group.items.length);

  // With both bars, the filled one leaves a band free at the top, where the
  // outline shows the planned length, and reaches down to the bottom.
  const inset = outline && solid ? Math.max(Math.min(Math.round(height * 0.15), 5), 2) : 0;
  const labelRect = solid ?? outline;

  // The horizontal span covered by both bars.
  const rects = [solid, outline].filter((rect): rect is Rect => rect !== undefined);
  const left = Math.min(...rects.map((rect) => rect.x));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));

  return (
    <>
      {menuPos && (
        <ContextMenu
          x={menuPos.x}
          y={menuPos.y}
          onClose={() => setMenuPos(undefined)}
          renderHeader={() => <div className={styles.menuHeader}>{tooltip}</div>}
          renderMenuItems={() => groups}
        />
      )}
      {hoverPos && !menuPos && (
        <Tooltip x={hoverPos.x} y={hoverPos.y}>
          {tooltip}
        </Tooltip>
      )}
      <g
        className={styles.task}
        opacity={dimmed ? 0.15 : 1}
        data-testid="gantt-task"
        data-dimmed={dimmed ? 'true' : 'false'}
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseMove={(e) => setHoverPos({ x: e.clientX, y: e.clientY })}
        onMouseLeave={() => {
          setHoverPos(undefined);
          onHoverChange?.(false);
        }}
        onClick={(e) => {
          // Keep the click from reaching the chart, where it clears the focus.
          e.stopPropagation();
          setHoverPos(undefined);
          if (groups.length === 0 && onActivate) {
            onActivate();
          } else {
            setMenuPos({ x: e.clientX, y: e.clientY });
          }
        }}
      >
        {outline && (
          <rect
            data-testid="gantt-task-outline"
            x={outline.x + 0.75}
            y={y + 0.75}
            width={Math.max(outline.width - 1.5, 1)}
            height={Math.max(height - 1.5, 1)}
            rx={2}
            ry={2}
            fill={color}
            fillOpacity={0.15}
            stroke={color}
            strokeWidth={1.5}
            strokeDasharray={dashed ? '4 3' : undefined}
          />
        )}
        {solid && (
          <rect
            data-testid="gantt-task-solid"
            x={solid.x}
            y={y + inset}
            width={solid.width}
            height={height - inset}
            rx={2}
            ry={2}
            fill={color}
          />
        )}
        {highlighted && labelRect && (
          <rect
            x={left - 1}
            y={y - 1}
            width={right - left + 2}
            height={height + 2}
            rx={3}
            ry={3}
            className={styles.highlight}
          />
        )}
        {label && labelRect && (
          <text
            x={labelRect.x + 4}
            y={y + (solid ? inset + (height - inset) / 2 : height / 2)}
            dominantBaseline="central"
            fontSize={LABEL_FONT_SIZE}
            fill={labelColor}
            pointerEvents="none"
          >
            {label}
          </text>
        )}
      </g>
    </>
  );
};

export const TASK_LABEL_FONT_SIZE = LABEL_FONT_SIZE;

const getStyles = (theme: GrafanaTheme2) => ({
  task: css({
    cursor: 'pointer',
  }),
  menuHeader: css({
    padding: theme.spacing(0.5, 1),
  }),
  highlight: css({
    fill: 'none',
    stroke: theme.colors.text.primary,
    strokeWidth: 2,
    pointerEvents: 'none',
  }),
});
