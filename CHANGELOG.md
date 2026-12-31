# Changelog

## [1.0.4](https://github.com/NunchakusLei/grafana-resource-gantt-panel/compare/v1.0.3...v1.0.4) (2026-12-31)


### Bug Fixes

* build releases with Node.js 24 so they can be signed ([77f0355](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/77f03550a349442069f161b21169eeaadea8e8a0))

## [1.0.3](https://github.com/NunchakusLei/grafana-resource-gantt-panel/compare/v1.0.2...v1.0.3) (2026-12-30)


### Bug Fixes

* keep working when the selected group leaves the data ([48a0132](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/48a0132f39816b266e0a65ddf7f5fd439d456864))
* show "No data" when the query returns no rows ([ba20b21](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/ba20b21a4aef31e749f3aed6f4a6c47acd3374ec))

## [1.0.2](https://github.com/NunchakusLei/grafana-resource-gantt-panel/compare/v1.0.1...v1.0.2) (2026-12-22)


### Bug Fixes

* **deps:** override parse5 to 8.1.1 to clear a security advisory ([dd5a13b](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/dd5a13b3be4288b253e9ea463d167946d5b22c99))

## [1.0.1](https://github.com/NunchakusLei/grafana-resource-gantt-panel/compare/v1.0.0...v1.0.1) (2026-12-22)


### Bug Fixes

* add screenshots for the plugin catalog ([bef5e1f](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/bef5e1fd59f3701ace537d42df20bfaf476cef30))

## 1.0.0 (2026-12-20)


### Features

* add Resource Gantt panel ([2544d8c](https://github.com/NunchakusLei/grafana-resource-gantt-panel/commit/2544d8ce385fafc1eaf13a38fad2f0727ecb559e))

## Changes from marcusolsson-gantt-panel 0.8.1

Resource Gantt 1.0.0 is a port of marcusolsson-gantt-panel v0.8.1 to current Grafana, as a new plugin.

- Works on Grafana 13.0 and later.
- New: one row per resource, with a step drawn on every resource it uses.
- New: planned, plan aligned, actual and overlaid views.
- New: focus on one process, dimming or hiding the others.
- New: optional automatic colors for text values.
- New: color options, with a selector and a legend on the panel to switch what the bars are colored by.
- Fixed: drag-to-zoom used the wrong vertical coordinate.
- Removed: the unused "Size by" option.
