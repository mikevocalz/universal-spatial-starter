import { test, expect } from 'playwright/test';

const password = process.env.TEST_ADMIN_PASSWORD;
const fixture = { name: 'Visual regression oak', key: 'visual-regression-oak', family: 'wood', premium: false, care: 'Wipe with a dry cloth.' };

test.beforeEach(async ({ page }) => {
  expect(password, 'Seed upload-fixture@atelier.test in the disposable CMS first').toBeTruthy();
  await page.goto('/admin/login');
  await page.locator('input[type=email]').fill('upload-fixture@atelier.test');
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.waitForURL(url => !url.pathname.includes('/login'));
  // Use the actual authenticated REST API and access rules, never a route mock.
  const result = await page.request.get('/payload-api/materials?where[key][equals]=' + fixture.key);
  expect(result.ok()).toBeTruthy();
  const { docs } = await result.json();
  if (!docs.length) {
    const created = await page.request.post('/payload-api/materials', { data: fixture });
    expect(created.status()).toBe(201);
  } else {
    expect(docs).toHaveLength(1);
    const reset = await page.request.patch('/payload-api/materials/' + docs[0].id, { data: fixture });
    expect(reset.ok()).toBeTruthy();
  }
  await page.goto('/admin/collections/materials');
  await expect(page.getByRole('table', { name: 'Materials', exact: true })
    .getByRole('checkbox', { name: 'Select ' + fixture.name, exact: true })).toBeEnabled();
});

test('shared collection table and keyboard row selection', async ({ page }) => {
  const table = page.getByRole('table', { name: 'Materials', exact: true });
  await expect(table.getByRole('link', { name: fixture.name, exact: true })).toBeVisible();
  const select = table.getByRole('checkbox', { name: 'Select ' + fixture.name, exact: true });
  await expect(select).toBeEnabled();
  await select.focus();
  await select.press('Space');
  await expect(select).toBeChecked();
  await select.press('Space');
  await expect(select).not.toBeChecked();
  await select.blur();
  // IDs and relative timestamps vary with database creation time. Keep all
  // layout, text, actions and row selection visible to the comparison.
  await expect(page.locator('.acme-dt-scroll').filter({ has: table })).toHaveScreenshot('materials-table.png', {
    mask: [table.locator('tbody tr td:last-child')],
  });
});

test('material editor preserves the semantic checkbox through save and reload', async ({ page }) => {
  await page.getByRole('link', { name: fixture.name, exact: true }).click();
  const premium = page.getByRole('checkbox', { name: 'Studio+ finish', exact: true });
  await expect(premium).toBeEnabled();
  await expect(premium).not.toBeChecked();
  await premium.focus();
  await premium.press('Space');
  await expect(premium).toBeChecked();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Updated successfully.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(premium).toBeEnabled();
  await expect(premium).toBeChecked();
  const field = page.locator('.field-type.checkbox').filter({ has: premium });
  await field.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await expect(field).toHaveScreenshot('material-premium-field.png');
});
