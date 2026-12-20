import { createTheme } from '@grafana/data';
import { labelColor } from './helpers';

const theme = createTheme();

describe('labelColor', () => {
  it('uses the mapped colour for a matching text', () => {
    expect(labelColor('Supply', theme, [{ text: 'Supply', color: 'orange' }])).toBe(
      theme.visualization.getColorByName('orange')
    );
  });

  it('falls back to green without a mapping', () => {
    expect(labelColor('Other', theme, [{ text: 'Supply', color: 'orange' }])).toBe(
      theme.visualization.getColorByName('green')
    );
    expect(labelColor('Other', theme)).toBe(theme.visualization.getColorByName('green'));
  });
});
