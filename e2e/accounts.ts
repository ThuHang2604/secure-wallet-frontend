import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export interface Account {
  username: string;
  email: string;
  password: string;
}

function requiredSetting(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`The E2E tests need ${name} in the .env file of the backend`);
  }
  return value;
}

export function adminAccount(): Account {
  return {
    username: requiredSetting('ADMIN_USERNAME'),
    email: requiredSetting('ADMIN_EMAIL'),
    password: requiredSetting('ADMIN_PASSWORD'),
  };
}

export function demoAccount(username: string): Account {
  return {
    username,
    email: `${username}@example.com`,
    password: requiredSetting('DEMO_PASSWORD'),
  };
}

/** Registers a new account through the form. The names are random, so the tests can run again. */
export async function register(page: Page): Promise<Account> {
  const username = `e2e-${randomUUID()}`;
  const account = { username, email: `${username}@example.com`, password: randomUUID() };

  await page.goto('/login');
  await page.getByRole('link', { name: 'Đăng ký ngay' }).click();
  await page.getByLabel('Tên đăng nhập').fill(account.username);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Đăng ký' }).click();
  await expect(page.getByText('Đăng ký tài khoản thành công')).toBeVisible();
  return account;
}

export async function submitLogin(page: Page, account: Account): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

export async function login(page: Page, account: Account): Promise<void> {
  await submitLogin(page, account);
  await expect(page.getByText(`@${account.username}`)).toBeVisible();
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
}
