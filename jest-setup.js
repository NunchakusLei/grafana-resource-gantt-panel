// Jest setup provided by Grafana scaffolding
import './.config/jest-setup';

// React's scheduler uses a MessageChannel when one exists, and its open port
// keeps Jest from exiting after tests that render components. Without it the
// scheduler falls back to timers.
delete global.MessageChannel;
