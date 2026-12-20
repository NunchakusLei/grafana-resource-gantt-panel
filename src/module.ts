import { FieldType, PanelPlugin } from '@grafana/data';
import { ColorEditor } from './components/ColorEditor';
import { FieldSelectEditor } from './components/FieldSelectEditor';
import { GanttPanel } from './components/GanttPanel';
import { GanttOptions } from './types';

export const plugin = new PanelPlugin<GanttOptions>(GanttPanel).useFieldConfig().setPanelOptions((builder) => {
  return builder
    .addBooleanSwitch({
      path: 'experiments.enabled',
      name: 'Enable experiments',
      description: `Try out new features that we're working on. Be aware that experiments can be unstable and may break your panel. Use at your own risk.`,
      category: ['Experiments'],
    })
    .addBooleanSwitch({
      path: 'experiments.lockToExtents',
      name: 'Lock to extents',
      description: 'Locks the view to the oldest start time and the most recent end time. This disables zooming.',
      category: ['Experiments'],
      showIf: (options) => options.experiments && options.experiments.enabled,
    })
    .addBooleanSwitch({
      path: 'experiments.relativeXAxis',
      name: 'Relative time',
      description: 'Displays the duration since the start of the first task.',
      category: ['Experiments'],
      showIf: (options) => options.experiments && options.experiments.enabled,
    })
    .addCustomEditor({
      id: 'textField',
      path: 'textField',
      name: 'Text',
      description: 'Field to use for the text. Must be unique. Defaults to the first textual field.',
      editor: FieldSelectEditor,
      category: ['Dimensions'],
      settings: {
        filterByType: [FieldType.string],
      },
    })
    .addCustomEditor({
      id: 'startField',
      path: 'startField',
      name: 'Start time',
      description: 'Field to use for the start time. Defaults to the first time field.',
      editor: FieldSelectEditor,
      category: ['Dimensions'],
      settings: {
        filterByType: [FieldType.time, FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'endField',
      path: 'endField',
      name: 'End time',
      description: 'Field to use for the end time. Defaults to the second time field.',
      editor: FieldSelectEditor,
      category: ['Dimensions'],
      settings: {
        filterByType: [FieldType.time, FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'colorByField',
      path: 'colorByField',
      name: 'Color by',
      description: 'Field to use for colors. Defaults to the text field.',
      editor: FieldSelectEditor,
      category: ['Dimensions'],
      settings: {
        filterByType: [FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'groupByField',
      path: 'groupByField',
      name: 'Group by',
      description: 'Field to use for grouping.',
      editor: FieldSelectEditor,
      category: ['Dimensions'],
      settings: {
        filterByType: [FieldType.string],
      },
    })
    .addCustomEditor({
      id: 'labelFields',
      path: 'labelFields',
      name: 'Labels',
      description: 'Fields to use as labels in the tooltip.',
      category: ['Dimensions'],
      editor: FieldSelectEditor,
      settings: {
        multi: true,
      },
    })
    .addCustomEditor({
      id: 'rowByField',
      path: 'rowByField',
      name: 'Row by (resource)',
      description:
        'Field with the resource a step uses. When set, the Y-axis has one row per resource and the text is shown on the bars.',
      editor: FieldSelectEditor,
      category: ['Resources and processes'],
      settings: {
        filterByType: [FieldType.string],
      },
    })
    .addCustomEditor({
      id: 'stepIdField',
      path: 'stepIdField',
      name: 'Step id',
      description: 'Field that identifies a step. Rows with the same value are one step that uses several resources.',
      editor: FieldSelectEditor,
      category: ['Resources and processes'],
      settings: {
        filterByType: [FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'processIdField',
      path: 'processIdField',
      name: 'Process id',
      description: 'Field that uniquely identifies the process a step belongs to. Enables focusing on one process.',
      editor: FieldSelectEditor,
      category: ['Resources and processes'],
      settings: {
        filterByType: [FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'processNameField',
      path: 'processNameField',
      name: 'Process name',
      description: 'Field with the display name of the process. Defaults to the process id.',
      editor: FieldSelectEditor,
      category: ['Resources and processes'],
      settings: {
        filterByType: [FieldType.string],
      },
    })
    .addRadio({
      path: 'focusMode',
      name: 'Steps outside the focused process',
      defaultValue: 'dim',
      category: ['Resources and processes'],
      settings: {
        options: [
          { label: 'Dim', value: 'dim' },
          { label: 'Hide', value: 'hide' },
        ],
      },
      showIf: (options) => Boolean(options.processIdField),
    })
    .addCustomEditor({
      id: 'plannedStartField',
      path: 'plannedStartField',
      name: 'Planned start time',
      description: 'Field with the planned start. When set, the start and end time fields are the actual times.',
      editor: FieldSelectEditor,
      category: ['Planned and actual'],
      settings: {
        filterByType: [FieldType.time, FieldType.string, FieldType.number],
      },
    })
    .addCustomEditor({
      id: 'plannedEndField',
      path: 'plannedEndField',
      name: 'Planned end time',
      description: 'Field with the planned end.',
      editor: FieldSelectEditor,
      category: ['Planned and actual'],
      settings: {
        filterByType: [FieldType.time, FieldType.string, FieldType.number],
      },
    })
    .addRadio({
      path: 'viewMode',
      name: 'Default view',
      description: 'The view shown when the panel loads. It can be switched on the panel.',
      defaultValue: 'overlaid',
      category: ['Planned and actual'],
      settings: {
        options: [
          { label: 'Planned', value: 'planned' },
          { label: 'Plan aligned', value: 'plannedAligned' },
          { label: 'Actual', value: 'actual' },
          { label: 'Overlaid', value: 'overlaid' },
        ],
      },
      showIf: (options) => Boolean(options.plannedStartField && options.plannedEndField),
    })
    .addCustomEditor({
      id: 'colorByChoices',
      path: 'colorByChoices',
      name: 'Color options',
      description:
        'Other fields to offer for coloring, for example the process, the step type or the resource. When set, a selector and a legend are shown on the panel.',
      editor: FieldSelectEditor,
      settings: {
        multi: true,
        filterByType: [FieldType.string, FieldType.number],
      },
    })
    .addBooleanSwitch({
      path: 'autoColors',
      name: 'Automatic colors',
      description: 'Give each color-by text value its own color when it has no color mapping.',
      defaultValue: false,
    })
    .addBooleanSwitch({
      path: 'showYAxis',
      name: 'Show Y-axis',
      defaultValue: true,
    })
    .addSelect({
      path: 'sortBy',
      name: 'Sort by',
      defaultValue: 'startTime',
      settings: {
        options: [
          {
            label: 'Text',
            value: 'text',
            description: 'Sort steps alphabetically by their text',
          },
          {
            label: 'Start time',
            value: 'startTime',
            description: 'Sort steps chronologically by their start time',
          },
        ],
      },
    })
    .addSelect({
      path: 'sortOrder',
      name: 'Sort order',
      defaultValue: 'asc',
      settings: {
        options: [
          {
            label: 'Ascending',
            value: 'asc',
            description: 'A-Z if sorting by text, or oldest to most recent if sorting by time',
          },
          {
            label: 'Descending',
            value: 'desc',
            description: 'Z-A if sorting by text, or most recent to oldest if sorting by time',
          },
        ],
      },
    })
    .addCustomEditor({
      id: 'colors',
      path: 'colors',
      name: 'Color mappings',
      editor: ColorEditor,
      showIf: (options, data) => {
        // This function duplicates the logic in GanttPanel to figure out
        // whether the Color by dimension is a string.

        if (!data || !data.length) {
          return false;
        }

        const frame = data[0];

        const textField = options.textField
          ? frame.fields.find((f) => f.name === options.textField)
          : frame.fields.find((f) => f.type === FieldType.string);

        const colorByField = options.colorByField
          ? frame.fields.find((f) => f.name === options.colorByField)
          : textField;

        if (!colorByField) {
          return false;
        }

        return colorByField.type === FieldType.string;
      },
    });
});
