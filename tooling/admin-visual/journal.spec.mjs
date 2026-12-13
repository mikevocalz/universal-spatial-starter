import { expect, test } from 'playwright/test';

test('Journal editor cancels safely and applies formatting to the intended section', async ({ page }) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);
  const response = await page.request.post('/payload-api/auth/sign-in/email', {
    headers: { Origin: 'http://localhost:5174' },
    data: { email: 'upload-fixture@atelier.test', password: process.env.TEST_ADMIN_PASSWORD },
    timeout: 90_000,
  });
  expect(response.ok(), 'Staff sign-in returned ' + response.status()).toBeTruthy();
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto('/admin/collections/blog-posts/create');
  await button('Add Section').click({ timeout: 35_000 });
  const paragraph = page.locator('textarea[name="sections.0.paragraph"]');
  await paragraph.fill('Oak and linen');
  await button('Format paragraph').click();
  const editor = page.locator('[contenteditable="true"]');
  await expect(editor).toHaveText('Oak and linen', { timeout: 35_000 });
  await editor.fill('Discard this draft');
  await button('Cancel formatting').click();
  await expect(paragraph).toHaveValue('Oak and linen');
  await expect(paragraph).toBeFocused();
  await button('Format paragraph').click();
  await editor.fill('Warm oak and linen');
  await editor.press('ControlOrMeta+a');
  await button('Bold').click();
  await expect(editor.locator('strong, b')).toHaveText('Warm oak and linen');
  await button('Apply to draft').click();
  await expect(paragraph).toHaveValue('Warm oak and linen');
  await button('Format paragraph').click();
  await expect(editor.locator('strong, b')).toHaveText('Warm oak and linen');
  await button('Cancel formatting').click();
});
