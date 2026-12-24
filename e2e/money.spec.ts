import { expect, test, type Page } from '@playwright/test';
import { demoAccount, login, logout, register } from './accounts';

async function topUp(page: Page, amount: string): Promise<void> {
  await page.getByRole('link', { name: 'Ví của tôi' }).click();
  await page.getByLabel('Số tiền nạp (VND)').fill(amount);
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Xác nhận nạp' }).click();
  await expect(page.getByText('Nạp tiền thành công!')).toBeVisible();
}

async function transfer(page: Page, recipient: string, amount: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByText('Chuyển tiền').click();
  await page.getByLabel(/người nhận/i).fill(recipient);
  await page.getByLabel(/Số tiền/).fill(amount);
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Xác nhận chuyển' }).click();
}

async function expectBalance(page: Page, balance: string): Promise<void> {
  await page.getByRole('link', { name: 'Tổng quan' }).click();
  await expect(page.locator('.balance-value')).toHaveText(balance);
}

test('money sent by one user arrives at the other, and both see it in their history', async ({
  page,
}) => {
  const recipient = await register(page);
  const sender = await register(page);

  await login(page, sender);
  await topUp(page, '500000');
  await transfer(page, recipient.username, '120000');
  await expect(page.getByText('Chuyển tiền thành công!')).toBeVisible();
  await expectBalance(page, '380.000 ₫');
  await expect(page.getByText(`Chuyển đến ${recipient.username}`)).toBeVisible();
  await logout(page);

  await login(page, recipient);
  await expectBalance(page, '120.000 ₫');
  await expect(page.getByText(`Nhận từ ${sender.username}`)).toBeVisible();
});

test('a transfer above the balance is refused and changes nothing', async ({ page }) => {
  const recipient = await register(page);
  const sender = await register(page);

  await login(page, sender);
  await topUp(page, '50000');
  await transfer(page, recipient.username, '50001');
  await expect(page.getByText('Số dư ví không đủ để thực hiện giao dịch.')).toBeVisible();
  await expectBalance(page, '50.000 ₫');
});

test('the demo accounts have transactions', async ({ page }) => {
  await login(page, demoAccount('demo.binh'));
  await expect(page.getByText('Nhận từ demo.an')).toBeVisible();
  await expect(page.getByText('Chuyển đến demo.chi')).toBeVisible();
  await expect(page.locator('.balance-value')).toHaveText('2.250.000 ₫');
});
