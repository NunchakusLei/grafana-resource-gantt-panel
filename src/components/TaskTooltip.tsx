import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Badge, useStyles2 } from '@grafana/ui';
import humanizeDuration from 'humanize-duration';
import React from 'react';

interface Props {
  label: string;
  processName?: string;
  /** The rows (resources) the step is drawn on. Shown when there are any. */
  resources?: string[];
  /** Whether planned times are configured. Without them only start and end are shown. */
  hasPlan: boolean;
  start?: number;
  end?: number;
  plannedStart?: number;
  plannedEnd?: number;
  now: number;
  formatTime: (time: number) => string;
  badges: string[];
}

const duration = (ms: number) => humanizeDuration(ms, { largest: 2, round: true });

/** Describes a signed difference, e.g. "2 minutes late" or "on time". */
const difference = (ms: number, more: string, less: string, same: string): string => {
  if (Math.abs(ms) < 1000) {
    return same;
  }
  return `${duration(Math.abs(ms))} ${ms > 0 ? more : less}`;
};

/** Tooltip content for a step. Always shows the true planned and actual times, whatever the view draws. */
export const TaskTooltip = ({
  label,
  processName,
  resources,
  hasPlan,
  start,
  end,
  plannedStart,
  plannedEnd,
  now,
  formatTime,
  badges,
}: Props) => {
  const styles = useStyles2(getStyles);

  const planned = plannedStart !== undefined && plannedEnd !== undefined;

  return (
    <div>
      <div className={styles.header}>{label}</div>
      {processName && <div className={styles.value}>{processName}</div>}
      {resources && resources.length > 0 && (
        <div className={styles.value}>
          {resources.length > 1 ? 'Resources' : 'Resource'}: {resources.join(', ')}
        </div>
      )}

      {!hasPlan && (
        <>
          {start !== undefined && <div className={styles.value}>Started at: {formatTime(start)}</div>}
          {end !== undefined && <div className={styles.value}>Ended at: {formatTime(end)}</div>}
          {start !== undefined && <div className={styles.faint}>{duration((end ?? now) - start)}</div>}
        </>
      )}

      {hasPlan && (
        <>
          <div className={styles.section}>Planned</div>
          {planned ? (
            <div className={styles.value}>
              {formatTime(plannedStart)} to {formatTime(plannedEnd)}{' '}
              <span className={styles.faintInline}>({duration(plannedEnd - plannedStart)})</span>
            </div>
          ) : (
            <div className={styles.faint}>No planned times</div>
          )}

          <div className={styles.section}>Actual</div>
          {start !== undefined ? (
            <div className={styles.value}>
              {formatTime(start)} to {end !== undefined ? formatTime(end) : 'now (running)'}{' '}
              <span className={styles.faintInline}>({duration((end ?? Math.max(now, start)) - start)})</span>
            </div>
          ) : (
            <div className={styles.faint}>Not started</div>
          )}

          {planned && start !== undefined && (
            <div className={styles.faint}>
              Start: {difference(start - plannedStart, 'late', 'early', 'on time')}
              {end !== undefined && (
                <>
                  <br />
                  Duration: {difference(end - start - (plannedEnd - plannedStart), 'longer', 'shorter', 'as planned')}
                </>
              )}
            </div>
          )}
        </>
      )}

      {badges.length > 0 && (
        <div>
          {badges.map((text, key) => (
            <Badge key={key} className={styles.badge} text={text} color="blue" />
          ))}
        </div>
      )}
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  header: css({
    fontWeight: theme.typography.fontWeightMedium,
    fontSize: theme.typography.body.fontSize,
    marginBottom: theme.spacing(1),
    color: theme.colors.text.primary,
  }),
  section: css({
    fontSize: theme.typography.bodySmall.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing(0.5),
  }),
  value: css({
    fontSize: theme.typography.body.fontSize,
    marginBottom: theme.spacing(0.5),
  }),
  faint: css({
    fontSize: theme.typography.body.fontSize,
    marginBottom: theme.spacing(0.5),
    color: theme.colors.text.secondary,
  }),
  faintInline: css({
    color: theme.colors.text.secondary,
  }),
  badge: css({
    marginRight: theme.spacing(0.5),
    '&:last-child': {
      marginRight: 0,
    },
    overflow: 'hidden',
    maxWidth: '100%',
  }),
});
