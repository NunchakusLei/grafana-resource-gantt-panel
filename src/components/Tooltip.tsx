import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Portal, useStyles2 } from '@grafana/ui';
import React, { useLayoutEffect, useRef, useState } from 'react';

interface Props {
  /** Mouse position in client coordinates. */
  x: number;
  y: number;
  children: React.ReactNode;
}

const OFFSET = 12;
const MARGIN = 8;

/**
 * Tooltip that follows the mouse and stays inside the browser window.
 */
export const Tooltip = ({ x, y, children }: Props) => {
  const styles = useStyles2(getStyles);
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    if (ref.current) {
      const { width, height } = ref.current.getBoundingClientRect();
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    }
  }, [children]);

  let left = x + OFFSET;
  if (left + size.width + MARGIN > window.innerWidth) {
    left = Math.max(x - OFFSET - size.width, MARGIN);
  }
  let top = y + OFFSET;
  if (top + size.height + MARGIN > window.innerHeight) {
    top = Math.max(y - OFFSET - size.height, MARGIN);
  }

  return (
    <Portal>
      <div ref={ref} className={styles.tooltip} style={{ left, top }} data-testid="gantt-tooltip">
        {children}
      </div>
    </Portal>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  tooltip: css({
    position: 'fixed',
    zIndex: theme.zIndex.tooltip,
    maxWidth: 500,
    pointerEvents: 'none',
    borderRadius: theme.shape.radius.default,
    border: `1px solid ${theme.colors.border.weak}`,
    backgroundColor: theme.colors.background.elevated,
    color: theme.colors.text.primary,
    padding: theme.spacing(1),
    boxShadow: theme.shadows.z3,
  }),
});
