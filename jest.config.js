// force timezone to UTC to allow tests to work regardless of local timezone
// generally used by snapshots, but can affect specific tests
process.env.TZ = 'UTC';

const { grafanaESModules, nodeModulesToTransform } = require('./.config/jest/utils');

// The d3 packages used by the chart ship only as ES modules.
const chartESModules = [
  'd3-array',
  'd3-axis',
  'd3-format',
  'd3-scale',
  'd3-selection',
  'd3-time',
  'd3-time-format',
  'internmap',
];

module.exports = {
  // Jest configuration provided by Grafana scaffolding
  ...require('./.config/jest.config'),
  transformIgnorePatterns: [nodeModulesToTransform([...grafanaESModules, ...chartESModules])],
};
