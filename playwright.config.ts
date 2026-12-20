import type { PluginOptions } from '@grafana/plugin-e2e';
import { defineConfig } from '@playwright/test';
import baseConfig from './.config/playwright.config';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig<PluginOptions>(baseConfig, {
  use: {
    // Set PW_CHANNEL=chrome to run the tests in an installed Google Chrome
    // instead of Playwright's downloaded Chromium.
    channel: process.env.PW_CHANNEL,
  },
});
