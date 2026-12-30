# Resource Gantt panel for Grafana

A Gantt chart panel that shows processes, their steps and the resources they use. See [src/README.md](src/README.md) for what it does and the data it expects.

![Three print jobs sharing a printer and a stapler: actual times drawn over the plan](src/img/screenshots/overlaid.png)

This is a port of [marcusolsson-gantt-panel](https://github.com/marcusolsson/grafana-gantt-panel) v0.8.1 by Marcus Olsson (Apache-2.0), which stopped working on current Grafana. The original source is in that repository, at the `main` branch.

- Plugin id: `nunchakuslei-resourcegantt-panel`
- Requires Grafana 13.4.0 or later
- See [Install on a Grafana server](#install-on-a-grafana-server) for loading a release build by hand

## Develop

Requires Node.js 24 (pinned in `mise.toml`) and Docker.

```sh
npm install
npm run dev        # build and watch
npm run server     # Grafana on http://localhost:3000 and a TimescaleDB test database
```

Three dashboards are provisioned:

- **Resource Gantt: port checks** uses the TestData data source and exercises the original features.
- **Resource Gantt: print jobs example** is the smallest example: three print jobs share a printer and a stapler, and each step also needs a worker. Its rows are written in the query itself, so it shows the row shape the panel expects. The catalog screenshots come from it.
- **Resource Gantt: sample schedule** reads an invented workshop schedule from TimescaleDB. See `tools/sample-data` for how it is made.

Changes to `src/plugin.json` need a restart of the Grafana container.

## Test

```sh
npm run typecheck
npm run lint
npm run test:ci
npm run build
PW_CHANNEL=chrome npm run e2e    # needs `npm run server` running; omit PW_CHANNEL to use Playwright's Chromium
```

## Install on a Grafana server

1. Run `npm run build`.
2. Copy the `dist` folder to the server's plugin directory as `nunchakuslei-resourcegantt-panel`, for example `/var/lib/grafana/plugins/nunchakuslei-resourcegantt-panel`.
3. Allow the unsigned plugin, either in `grafana.ini`:

   ```ini
   [plugins]
   allow_loading_unsigned_plugins = nunchakuslei-resourcegantt-panel
   ```

   or with the environment variable `GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS=nunchakuslei-resourcegantt-panel`.

4. Restart Grafana.

## Sample tables

`provisioning/timescaledb/01-schema.sql` defines the tables the sample dashboard reads: `steps`, with one row per step, and `step_resources`, with one row per step and resource. The dashboard query joins them, so the panel gets one row for each resource a step uses:

```sql
SELECT
  s.step_id,
  s.description    AS step,
  r.resource_name  AS resource,
  s.process_id,
  s.process_name,
  s.step_type,
  s.planned_start,
  s.planned_end,
  s.actual_start,
  s.actual_end
FROM steps s
JOIN step_resources r USING (step_id)
ORDER BY s.planned_start, s.step_id, r.resource_name
```

## Releasing

Releases are made by [release-please](https://github.com/googleapis/release-please) from the commit messages, which follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:` and so on).

1. Every push to `main` updates a release pull request with the next version and the changelog entry.
2. Merging that pull request creates the tag `vX.Y.Z`.
3. The tag starts the Release workflow, which builds the plugin and attaches the zip to a draft GitHub release. Review the draft and publish it.

Step 3 needs a personal access token saved as the repository secret `RELEASE_PLEASE_TOKEN`, with read and write access to contents, pull requests and issues (release-please labels its pull request). Without it the pull request and tag are still created, but the tag does not start the Release workflow.

The Release workflow signs the build when the repository secret `GRAFANA_ACCESS_POLICY_TOKEN` holds a Grafana Cloud access policy token with the `plugins:write` scope. Without it the build is unsigned.
