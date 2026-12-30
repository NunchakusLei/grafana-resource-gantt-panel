import { Field, FieldType, PanelProps } from '@grafana/data';
import { useTheme2 } from '@grafana/ui';
import React from 'react';
import { GanttOptions } from '../types';
import { toTimeField } from '../utils/time';
import { GanttChart } from './GanttChart';
import { PanelWizard } from './PanelWizard';

const usage = {
  schema: [
    { type: FieldType.string, description: 'Step name' },
    { type: FieldType.time, description: 'Step start time' },
    { type: FieldType.time, description: 'Step end time' },
  ],
};

type Props = PanelProps<GanttOptions>;

export const GanttPanel = ({ options, data, width, height, timeRange, onChangeTimeRange, timeZone }: Props) => {
  const theme = useTheme2();

  // Only the first data frame is used.
  const frame = data.series[0];

  // A query that returns nothing is not a configuration problem: the time
  // range or a filter may just be empty.
  if (!frame || frame.length === 0) {
    return (
      <div
        data-testid="gantt-no-data"
        style={{
          width,
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: theme.colors.text.secondary,
        }}
      >
        No data
      </div>
    );
  }

  const byName = (name?: string): Field | undefined => (name ? frame.fields.find((f) => f.name === name) : undefined);

  // Find the fields we're going to be using for the visualization. If the user
  // has set the field explicitly we use that one, otherwise we guess based on
  // the expected field type.
  const textField = options.textField
    ? byName(options.textField)
    : frame.fields.find((f) => f.type === FieldType.string);

  // The planned time fields are never used as guesses for the start and end.
  const plannedStartRaw = byName(options.plannedStartField);
  const plannedEndRaw = byName(options.plannedEndField);
  const timeFields = frame.fields.filter(
    (f) => f.type === FieldType.time && f !== plannedStartRaw && f !== plannedEndRaw
  );

  const rawStartField = options.startField ? byName(options.startField) : timeFields[0];
  const startField = toTimeField(rawStartField, timeZone, theme);

  const rawEndField = options.endField ? byName(options.endField) : timeFields.find((f) => f !== rawStartField);
  const endField = toTimeField(rawEndField, timeZone, theme);

  // Make sure that all fields have been configured before we continue.
  if (!textField || !startField || !endField) {
    return (
      <div style={{ width, height }}>
        <PanelWizard
          {...usage}
          fields={frame.fields.map((field) => {
            if (startField && startField.name === field.name) {
              return startField;
            }
            if (endField && endField.name === field.name) {
              return endField;
            }
            return field;
          })}
        />
      </div>
    );
  }

  const colorByField = options.colorByField ? byName(options.colorByField) : textField;

  // Optional dimensions.
  const groupByField = byName(options.groupByField);
  const labelFields = options.labelFields?.map((name) => byName(name)) ?? [];

  return (
    <GanttChart
      textField={textField}
      startField={startField}
      endField={endField}
      colorByField={colorByField ?? textField}
      colorChoiceFields={(options.colorByChoices ?? [])
        .map((name) => byName(name))
        .filter((f): f is Field => f !== undefined)}
      groupByField={groupByField}
      labelFields={labelFields}
      rowByField={byName(options.rowByField)}
      stepIdField={byName(options.stepIdField)}
      plannedStartField={toTimeField(plannedStartRaw, timeZone, theme)}
      plannedEndField={toTimeField(plannedEndRaw, timeZone, theme)}
      processIdField={byName(options.processIdField)}
      processNameField={byName(options.processNameField)}
      viewMode={options.viewMode ?? 'overlaid'}
      focusMode={options.focusMode ?? 'dim'}
      autoColors={Boolean(options.autoColors)}
      timeRange={timeRange}
      timeZone={timeZone}
      width={width}
      height={height}
      onChangeTimeRange={onChangeTimeRange}
      experiments={options.experiments}
      sortBy={options.sortBy}
      sortOrder={options.sortOrder}
      colors={options.colors}
      showYAxis={options.showYAxis}
    />
  );
};
