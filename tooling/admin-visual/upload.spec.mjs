import { test, expect } from 'playwright/test';

test('invalid GLB files stay local and can be removed before retrying', async ({ page }, testInfo) => {
  const password = process.env.TEST_ADMIN_PASSWORD;
  expect(password).toBeTruthy();
  await page.goto('/admin/login');
  await page.locator('input[type=email]').fill('upload-fixture@atelier.test');
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.waitForURL(url => !url.pathname.includes('/login'));

  const requests = [];
  await page.route('**/payload-api/spatial-models/uploads**', async route => {
    requests.push(route.request().method());
    await route.abort();
  });
  await page.goto('/admin/collections/spatial-models');
  const picker = page.getByLabel('Choose GLB file', { exact: true });
  await expect(picker).toBeEnabled();
  const remove = page.getByRole('button', { name: 'Remove transfer', exact: true });
  await expect(remove).toHaveCount(0);
  const truncated = Buffer.alloc(12);
  truncated.write('glTF');
  truncated.writeUInt32LE(2, 4);
  truncated.writeUInt32LE(256, 8);
  for (const [name, buffer, message] of [
    ['empty.glb', Buffer.alloc(0), 'This file is empty. Export the model again.'],
    ['truncated.glb', truncated, 'This GLB is cut short or padded. Export it again.'],
  ]) {
    await picker.setInputFiles({ name, mimeType: 'model/gltf-binary', buffer });
    const alert = page.getByRole('alert').filter({ hasText: message });
    await expect(alert).toBeVisible();
    await testInfo.attach(name + '-error', { body: await page.screenshot(), contentType: 'image/png' });
    await remove.click();
    await expect(alert).toHaveCount(0);
    await expect(remove).toHaveCount(0);
    await expect(picker).toBeEnabled();
  }
  expect(requests).toEqual([]);
});
