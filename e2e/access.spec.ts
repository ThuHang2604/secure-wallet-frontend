import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { adminAccount, login, logout, register, submitLogin } from './accounts';

test('a visitor is sent to the login page', async ({ page }) => {
  await page.goto('/wallet');
  await expect(page).toHaveURL('/login');
});

test('the browser refuses scripts that are not files of this site', async ({ page }) => {
  const response = await page.goto('/login');
  // The online demo gets its headers from vercel.json, this stack from docker/nginx.conf
  const policy = response?.headers()['content-security-policy'];
  expect(policy).toContain("script-src 'self'");
  expect(readFileSync('vercel.json', 'utf8')).toContain(`"value": "${policy}"`);

  const injected = page.addScriptTag({ content: 'document.title = "injected"' });
  await expect(injected).rejects.toThrow(/Content Security Policy/);
  await expect(page).not.toHaveTitle('injected');
});

test('a session survives a reload and ends with logout', async ({ page }) => {
  const user = await register(page);
  await login(page, user);

  await page.reload();
  await expect(page.getByText(`@${user.username}`)).toBeVisible();

  await logout(page);
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/login');
});

test('a user cannot open the admin pages', async ({ page }) => {
  await login(page, await register(page));
  await page.goto('/admin/users');
  await expect(page.getByText('Bạn không có quyền truy cập trang này.')).toBeVisible();
});

test('an admin locks a user, who can then no longer sign in', async ({ page }) => {
  const reason = 'E2E test';
  const user = await register(page);

  await login(page, adminAccount());
  await page.getByLabel('Tên đăng nhập hoặc email').fill(user.username);
  await page.getByRole('button', { name: 'Tìm kiếm' }).click();
  await page
    .getByRole('row', { name: user.username })
    .getByRole('button', { name: 'Khóa tài khoản' })
    .click();
  await page.getByLabel('Lý do').fill(reason);
  await page.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByText(`Đã khóa tài khoản ${user.username}.`)).toBeVisible();

  await page.getByRole('link', { name: 'Nhật ký' }).click();
  const newestEvent = page.getByRole('row').nth(1);
  await expect(newestEvent).toContainText('Khóa tài khoản');
  await expect(newestEvent).toContainText(user.username);
  await expect(newestEvent).toContainText(reason);
  await logout(page);

  await submitLogin(page, user);
  await expect(page.getByRole('alert')).toContainText('tài khoản đã bị vô hiệu hóa');
});
