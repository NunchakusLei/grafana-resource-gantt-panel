import { test, expect } from '@grafana/plugin-e2e';

const PORT_DASHBOARD = 'dashboard.json';

test('draws one bar per task', async ({ gotoPanelEditPage, readProvisionedDashboard }) => {
  const dashboard = await readProvisionedDashboard({ fileName: PORT_DASHBOARD });
  const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
  await expect(panelEditPage.panel.locator.getByTestId('gantt-task')).toHaveCount(6);
});

test('shows a tooltip with the task times on hover', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: PORT_DASHBOARD });
  const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
  await panelEditPage.panel.locator.getByTestId('gantt-task').first().hover();
  await expect(page.getByTestId('gantt-tooltip')).toContainText('Design');
  await expect(page.getByTestId('gantt-tooltip')).toContainText('Started at');
});

test('shows the help screen when the query has no usable fields', async ({
  gotoPanelEditPage,
  readProvisionedDashboard,
}) => {
  const dashboard = await readProvisionedDashboard({ fileName: PORT_DASHBOARD });
  const panelEditPage = await gotoPanelEditPage({ dashboard, id: '5' });
  await expect(panelEditPage.panel.locator.getByTestId('gantt-wizard')).toContainText('Step start time');
});

const SCHEDULE_DASHBOARD = 'schedule.json';

test.describe('schedule from TimescaleDB', () => {
  test('draws each step on every resource it uses, planned over actual', async ({
    gotoPanelEditPage,
    readProvisionedDashboard,
  }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
    const panel = panelEditPage.panel.locator;

    // 85 steps on 133 step-resource pairs; every one has a plan, and the started ones a filled bar.
    await expect(panel.getByTestId('gantt-task')).toHaveCount(133);
    await expect(panel.getByTestId('gantt-task-outline')).toHaveCount(133);
    await expect(panel.getByTestId('gantt-task-solid')).not.toHaveCount(0);
    await expect(panel.getByTestId('gantt-task-solid')).not.toHaveCount(133);
  });

  test('switches between the planned, actual and overlaid views', async ({
    gotoPanelEditPage,
    readProvisionedDashboard,
  }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
    const panel = panelEditPage.panel.locator;
    const views = panel.getByTestId('gantt-view-select');

    await views.getByRole('radio', { name: 'Planned' }).click({ force: true });
    // The plan keeps its outlined style, with no filled bars.
    await expect(panel.getByTestId('gantt-task-outline')).toHaveCount(133);
    await expect(panel.getByTestId('gantt-task-solid')).toHaveCount(0);

    // The aligned plan has the same outlines as the overlaid view, without the filled bars.
    await views.getByRole('radio', { name: 'Plan aligned' }).click({ force: true });
    await expect(panel.getByTestId('gantt-task-outline')).toHaveCount(133);
    await expect(panel.getByTestId('gantt-task-solid')).toHaveCount(0);

    await views.getByRole('radio', { name: 'Actual' }).click({ force: true });
    await expect(panel.getByTestId('gantt-task-outline')).toHaveCount(0);
    await expect(panel.getByTestId('gantt-task')).not.toHaveCount(133);
  });

  test('lists all resources of a step in the tooltip', async ({
    gotoPanelEditPage,
    readProvisionedDashboard,
    page,
  }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
    // The last bar is a workbench step, which also uses the operator.
    await panelEditPage.panel.locator.getByTestId('gantt-task').last().hover();
    await expect(page.getByTestId('gantt-tooltip')).toContainText('Resources:');
    await expect(page.getByTestId('gantt-tooltip')).toContainText('Planned');
  });

  test('focuses a process when one of its bars is clicked and clears on an empty click', async ({
    gotoPanelEditPage,
    readProvisionedDashboard,
  }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
    const panel = panelEditPage.panel.locator;
    const dimmed = panel.locator('[data-testid="gantt-task"][data-dimmed="true"]');

    await expect(dimmed).toHaveCount(0);
    await panel.getByTestId('gantt-task').first().click();
    await expect(dimmed).not.toHaveCount(0);

    // The bottom-left corner of the chart is below the Y-axis and has no bars.
    const box = (await panel.getByTestId('gantt-chart').boundingBox())!;
    await panel.getByTestId('gantt-chart').click({ position: { x: 5, y: box.height - 5 } });
    await expect(dimmed).toHaveCount(0);
  });

  test('recolors the bars when another color option is picked', async ({
    gotoPanelEditPage,
    readProvisionedDashboard,
    page,
  }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '1' });
    const panel = panelEditPage.panel.locator;
    const legend = panel.getByTestId('gantt-legend');

    // By step type, the default.
    await expect(legend).toContainText('Assemble');

    await panel.getByTestId('gantt-color-select').getByRole('combobox').click();
    await page.getByRole('option', { name: 'Color: Process name' }).click();
    await expect(legend).toContainText('Bookshelf');
    await expect(legend).not.toContainText('Assemble');
  });

  test('hides other processes when the focus mode is hide', async ({ gotoPanelEditPage, readProvisionedDashboard }) => {
    const dashboard = await readProvisionedDashboard({ fileName: SCHEDULE_DASHBOARD });
    const panelEditPage = await gotoPanelEditPage({ dashboard, id: '2' });
    const panel = panelEditPage.panel.locator;

    await expect(panel.getByTestId('gantt-task')).toHaveCount(133);
    await panel.getByTestId('gantt-task').first().click();
    await expect(panel.getByTestId('gantt-task')).not.toHaveCount(133);
  });
});
