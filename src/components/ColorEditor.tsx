import { css } from '@emotion/css';
import { GrafanaTheme2, StandardEditorProps } from '@grafana/data';
import { Button, ColorPicker, IconButton, Input, useStyles2 } from '@grafana/ui';
import React, { ChangeEvent } from 'react';
import { ColorMapping } from '../types';

type Props = StandardEditorProps<ColorMapping[] | undefined>;

/** Option editor for the list of text-to-colour mappings. */
export const ColorEditor = ({ value, onChange }: Props) => {
  const styles = useStyles2(getStyles);
  const colors = value ?? [];

  const onTextChange = (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    onChange(colors.map((v, i) => (i === index ? { ...v, text } : v)));
  };
  const onColorChange = (index: number) => (color: string) => {
    onChange(colors.map((v, i) => (i === index ? { ...v, color } : v)));
  };
  const addColor = () => {
    onChange([...colors, { text: '', color: 'green' }]);
  };
  const onRemoveColor = (index: number) => {
    onChange(colors.filter((_, i) => i !== index));
  };

  return (
    <>
      <Button variant="secondary" size="sm" icon="plus" fullWidth className={styles.add} onClick={addColor}>
        Add color mapping
      </Button>
      <div>
        {colors.map(({ text, color }, i) => (
          <Input
            key={i}
            type="text"
            className={styles.row}
            prefix={
              <div className={styles.picker}>
                <ColorPicker color={color} onChange={onColorChange(i)} />
              </div>
            }
            value={text}
            onChange={onTextChange(i)}
            suffix={<IconButton name="trash-alt" aria-label="Remove color mapping" onClick={() => onRemoveColor(i)} />}
          />
        ))}
      </div>
    </>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  add: css({
    width: '100%',
    marginBottom: theme.spacing(1),
  }),
  row: css({
    marginBottom: theme.spacing(1),
  }),
  picker: css({
    padding: theme.spacing(0, 1),
  }),
});
