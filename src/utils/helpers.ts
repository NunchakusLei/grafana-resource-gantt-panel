import { GrafanaTheme2 } from '@grafana/data';
import { ColorMapping } from '../types';

const defaultColor = 'green';

/**
 * Resolves the bar colour for a text value: the user's colour mapping if one
 * matches, otherwise the default colour.
 */
export const labelColor = (label: string, theme: GrafanaTheme2, colors?: ColorMapping[]): string => {
  const mapping = (colors ?? []).find((col) => col.text === label);
  const color = mapping?.color ?? defaultColor;

  return theme.visualization.getColorByName(color);
};
