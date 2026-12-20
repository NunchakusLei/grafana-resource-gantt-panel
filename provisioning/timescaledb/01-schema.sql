-- Sample schedule tables for the Resource Gantt panel.
--
-- Each step is stored once, and step_resources lists the resources it uses, so
-- a step that needs several resources is still a single step.

CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE IF NOT EXISTS steps (
    step_id       TEXT        NOT NULL,  -- unique among all steps
    process_id    TEXT        NOT NULL,  -- the process the step belongs to (unique, not for display)
    process_name  TEXT        NOT NULL,  -- display name of the process
    step_num      INTEGER,               -- position of the step in its process
    step_type     TEXT,
    description   TEXT        NOT NULL,
    planned_start TIMESTAMPTZ NOT NULL,
    planned_end   TIMESTAMPTZ NOT NULL,
    actual_start  TIMESTAMPTZ,           -- NULL until the step starts
    actual_end    TIMESTAMPTZ,           -- NULL until the step ends
    PRIMARY KEY (step_id, planned_start)
);

CREATE TABLE IF NOT EXISTS step_resources (
    step_id       TEXT NOT NULL,
    resource_name TEXT NOT NULL,
    resource_type TEXT,
    PRIMARY KEY (step_id, resource_name)
);

SELECT create_hypertable('steps', 'planned_start', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS steps_process_idx ON steps (process_id, planned_start);
