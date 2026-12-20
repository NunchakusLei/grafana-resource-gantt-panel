import { css } from '@emotion/css';
import { Field, FieldType, GrafanaTheme2 } from '@grafana/data';
import { Icon, useStyles2 } from '@grafana/ui';
import React from 'react';

export interface SchemaItem {
  type: FieldType;
  description: string;
}

interface Props {
  /** The fields the panel needs. */
  schema: SchemaItem[];
  /** The fields found in the query result, if any. */
  fields?: Field[];
  /** Link to documentation. */
  url?: string;
}

/**
 * Help screen shown when the query result does not contain the fields the
 * panel needs. Lists what is required and what was found.
 */
export const PanelWizard = ({ schema, fields, url }: Props) => {
  const styles = useStyles2(getStyles);

  // Tick off each required field against a distinct field of that type.
  const remaining = [...(fields ?? [])];
  const report = schema.map((item) => {
    const index = remaining.findIndex((field) => field.type === item.type);
    const found = index >= 0;
    if (found) {
      remaining.splice(index, 1);
    }
    return { ...item, found };
  });

  return (
    <div className={styles.root} data-testid="gantt-wizard">
      <div className={styles.box}>
        <p className={styles.title}>Configure your query</p>
        <p>The query needs to return these fields, or you can set them under the panel options.</p>
        <ul className={styles.list}>
          {report.map((item, key) => (
            <li key={key}>
              <Icon
                name={item.found ? 'check-circle' : 'circle'}
                className={item.found ? styles.found : styles.missing}
              />{' '}
              {item.description} <span className={styles.type}>({item.type})</span>
            </li>
          ))}
        </ul>
        {fields && fields.length > 0 && (
          <p className={styles.type}>
            Fields in the result: {fields.map((field) => `${field.name} (${field.type})`).join(', ')}
          </p>
        )}
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className={styles.link}>
            Read the documentation
          </a>
        )}
      </div>
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  root: css({
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'auto',
  }),
  box: css({
    maxWidth: 480,
    padding: theme.spacing(2),
  }),
  title: css({
    fontSize: theme.typography.h5.fontSize,
    fontWeight: theme.typography.fontWeightMedium,
  }),
  list: css({
    listStyle: 'none',
    marginBottom: theme.spacing(2),
  }),
  found: css({
    color: theme.colors.success.text,
  }),
  missing: css({
    color: theme.colors.text.secondary,
  }),
  type: css({
    color: theme.colors.text.secondary,
  }),
  link: css({
    color: theme.colors.text.link,
  }),
});
