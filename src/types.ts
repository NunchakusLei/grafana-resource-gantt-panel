import { FocusMode, ViewMode } from './utils/model';

export type SortBy = 'text' | 'startTime';
export type SortOrder = 'asc' | 'desc';

export interface ColorMapping {
  text: string;
  color: string;
}

export interface Experiments {
  enabled: boolean;
  lockToExtents: boolean;
  relativeXAxis: boolean;
}

/**
 * Panel options. The names up to `experiments` are unchanged from
 * marcusolsson-gantt-panel so that saved panel JSON can be migrated by
 * changing only the panel `type`.
 */
export interface GanttOptions {
  textField?: string;
  startField?: string;
  endField?: string;
  colorByField?: string;
  groupByField?: string;
  labelFields: string[];
  sortBy: SortBy;
  sortOrder: SortOrder;
  showYAxis: boolean;

  colors?: ColorMapping[];

  experiments: Experiments;

  // Options added by Resource Gantt. All are optional: with none of them set
  // the panel behaves like the original.

  /** Field with the resource a step uses. When set, the Y-axis has one row per resource. */
  rowByField?: string;
  /** Field that identifies a step. Rows with the same value are one step drawn on several resources. */
  stepIdField?: string;
  /** Fields with the planned times. When set, the start and end fields are the actual times. */
  plannedStartField?: string;
  plannedEndField?: string;
  /** Field that uniquely identifies the process a step belongs to. Enables focusing on a process. */
  processIdField?: string;
  /** Field with the display name of the process. */
  processNameField?: string;
  /** The view shown when the panel loads, if planned times are configured. */
  viewMode?: ViewMode;
  /** What happens to steps outside the focused process. */
  focusMode?: FocusMode;
  /** Fields offered in the Color by selector on the panel, in addition to the color by field. */
  colorByChoices?: string[];
  /** Give each colour-by text value its own colour when it has no colour mapping. */
  autoColors?: boolean;
}
