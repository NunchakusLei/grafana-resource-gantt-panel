# Resource Gantt

A Gantt chart panel for Grafana that shows processes, their steps and the resources they use.

![Three print jobs sharing a printer and a stapler: actual times drawn over the plan](https://raw.githubusercontent.com/NunchakusLei/grafana-resource-gantt-panel/main/src/img/screenshots/overlaid.png)

It is a continuation of [marcusolsson-gantt-panel](https://github.com/marcusolsson/grafana-gantt-panel) by Marcus Olsson, ported to current Grafana, with three additions:

- **Steps on several resources.** The Y-axis can have one row per resource, and a step that uses several resources is drawn on each of them.
- **Planned against actual.** Show the plan, the execution, or both overlaid.
- **Process focus.** Click a step or pick a process to dim or hide the steps of all other processes.

The plan only, with steps that have not started drawn dashed:

![The plan only](https://raw.githubusercontent.com/NunchakusLei/grafana-resource-gantt-panel/main/src/img/screenshots/planned.png)

One process in focus, the others dimmed:

![Focus on one process](https://raw.githubusercontent.com/NunchakusLei/grafana-resource-gantt-panel/main/src/img/screenshots/focus.png)

## Data

The panel reads the first data frame of the query result, with one row per bar.

Minimum: a text field (step name), a start time and an end time. Times can be time, number (epoch milliseconds) or text fields.

For the additions, return one row for each step and resource:

| Field                          | Option                               | Meaning                               |
| ------------------------------ | ------------------------------------ | ------------------------------------- |
| `step`                         | Text                                 | Step name, shown on the bar           |
| `step_id`                      | Step id                              | Same value on every row of one step   |
| `resource`                     | Row by (resource)                    | The Y-axis row                        |
| `process_id`                   | Process id                           | Unique id of the process, never shown |
| `process_name`                 | Process name                         | Shown when focusing                   |
| `planned_start`, `planned_end` | Planned start time, Planned end time | The plan                              |
| `actual_start`, `actual_end`   | Start time, End time                 | The execution; empty until it happens |

## Views

When planned times are configured, a selector on the panel switches between:

- **Planned:** the plan at its planned times, as outlined bars. The outline is dashed for steps that have not started.
- **Plan aligned:** only the plan, but placed as in the overlaid view. A started step's outline begins at its actual start and lasts the planned duration; steps that have not started stay at their planned times.
- **Actual:** the execution at its actual times. A step that has started but not ended is drawn up to now.
- **Overlaid:** the plan as an outlined bar behind the filled actual bar. Once a step has started, the outlined bar starts at the actual start and lasts the planned duration, so the two compare how long the step took without the delay inherited from earlier steps. A step that has not started shows only a dashed outline at its planned times.

The tooltip always shows the true planned and actual times.

## Colors

Bars are colored by the "Color by" field: thresholds for a number field, color mappings for a text field. Turn on "Automatic colors" to give every text value its own color.

List more fields under "Color options", for example the process, the step type and the resource, to get a selector and a legend on the panel for switching between them.

## Migrating from marcusolsson-gantt-panel

The original option names are unchanged. In the dashboard JSON, change the panel `type` from `marcusolsson-gantt-panel` to `nunchakuslei-resourcegantt-panel`.
