import { FieldType, StandardEditorProps } from '@grafana/data';
import { Combobox, ComboboxOption, MultiCombobox } from '@grafana/ui';
import React from 'react';

export interface FieldSelectSettings {
  /** Only offer fields of these types. All fields are offered when unset. */
  filterByType?: FieldType[];
  /** Allow selecting several fields. The option value is then a string array. */
  multi?: boolean;
}

type Props = StandardEditorProps<string | string[] | undefined, FieldSelectSettings>;

/**
 * Option editor that selects one or several fields by name. The stored value
 * is the field name (or an array of names), matching the format written by
 * the original marcusolsson-gantt-panel.
 */
export const FieldSelectEditor = ({ item, value, onChange, context, id }: Props) => {
  const { filterByType, multi } = item.settings ?? {};

  const names = new Set<string>();
  for (const frame of context.data ?? []) {
    for (const field of frame.fields) {
      if (!filterByType || filterByType.includes(field.type)) {
        names.add(field.name);
      }
    }
  }
  const options: Array<ComboboxOption<string>> = [...names].map((name) => ({ label: name, value: name }));

  if (multi) {
    const selected = Array.isArray(value) ? value : value ? [value] : [];
    return (
      <MultiCombobox
        id={id}
        options={options}
        value={selected}
        onChange={(selection) => onChange(selection.map((option) => option.value))}
      />
    );
  }

  const selected = Array.isArray(value) ? value[0] : value;
  return (
    <Combobox
      id={id}
      options={options}
      value={selected ?? null}
      isClearable
      createCustomValue
      onChange={(option) => onChange(option?.value ?? undefined)}
    />
  );
};
