import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileResponse } from '../../api/types';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { getAccessToken } from '../auth/tokenStore';

const profile: ProfileResponse = {
  displayName: 'Nguyễn Thị Minh Khai',
  email: 'alice@example.com',
  role: 'USER',
  username: 'alice',
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function createRefreshResponse(): Response {
  return createJsonResponse({
    token: 'profile-access-token',
    username: 'alice',
    email: 'alice@example.com',
  });
}

function renderApp(initialEntries: string[] = ['/profile']) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function profileResponseWithDisplayName(displayName: string): ProfileResponse {
  return { ...profile, displayName };
}

describe('ProfilePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads account details and updates a Vietnamese display name', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        return createRefreshResponse();
      }
      if (url.endsWith('/api/users/me') && init?.method === 'GET') {
        return createJsonResponse(profile);
      }
      if (url.endsWith('/api/users/me') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { displayName: string };
        return createJsonResponse(profileResponseWithDisplayName(body.displayName));
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();

    expect(await screen.findByText('Nguyễn Thị Minh Khai')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('Người dùng')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveTextContent('Hồ sơ');

    const displayNameInput = screen.getByLabelText('Chỉnh sửa tên hiển thị');
    expect(displayNameInput).toHaveAttribute('maxLength', '100');
    await user.clear(displayNameInput);
    await user.type(displayNameInput, 'Đặng Thị Hương');
    await user.click(screen.getByRole('button', { name: 'Lưu tên hiển thị' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Đã cập nhật tên hiển thị.');
    expect(screen.getByText('Đặng Thị Hương')).toBeInTheDocument();
    const updateCall = fetchSpy.mock.calls.find(
      ([url, init]) => String(url).endsWith('/api/users/me') && init?.method === 'PATCH',
    );
    expect(updateCall).toBeDefined();
    expect(JSON.parse(String(updateCall?.[1]?.body))).toEqual({
      displayName: 'Đặng Thị Hương',
    });
  });

  it('changes the password successfully without ending the current session', async () => {
    const user = userEvent.setup();
    let resolvePasswordChange!: (response: Response) => void;
    const pendingPasswordChange = new Promise<Response>((resolve) => {
      resolvePasswordChange = resolve;
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        return Promise.resolve(createRefreshResponse());
      }
      if (url.endsWith('/api/users/me') && init?.method === 'GET') {
        return Promise.resolve(createJsonResponse(profile));
      }
      if (url.endsWith('/api/users/me/password')) {
        return pendingPasswordChange;
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();

    await screen.findByText('Nguyễn Thị Minh Khai');
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'current-password');
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'new-password-123');
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'new-password-123');
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));

    const pendingButton = screen.getByRole('button', { name: 'Đang đổi mật khẩu...' });
    expect(pendingButton).toBeDisabled();
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toBeDisabled();
    const passwordCall = fetchSpy.mock.calls.find(([url]) =>
      String(url).endsWith('/api/users/me/password'),
    );
    expect(JSON.parse(String(passwordCall?.[1]?.body))).toEqual({
      currentPassword: 'current-password',
      newPassword: 'new-password-123',
    });

    resolvePasswordChange(new Response(null, { status: 204 }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đổi mật khẩu thành công. Phiên đăng nhập hiện tại vẫn được giữ.',
    );
    expect(getAccessToken()).toBe('profile-access-token');
    expect(screen.getByRole('heading', { name: 'Hồ sơ' })).toBeInTheDocument();
  });

  it('shows a wrong-current-password error without refreshing or logging out', async () => {
    const user = userEvent.setup();
    let refreshCount = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        return createRefreshResponse();
      }
      if (url.endsWith('/api/users/me') && init?.method === 'GET') {
        return createJsonResponse(profile);
      }
      if (url.endsWith('/api/users/me/password')) {
        return createJsonResponse(
          {
            timestamp: '2026-12-08T09:00:00Z',
            status: 401,
            code: 'INVALID_CREDENTIALS',
            message: 'Current password is incorrect',
            path: '/api/users/me/password',
            requestId: 'req-wrong-current-password',
          },
          401,
        );
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();

    await screen.findByText('Nguyễn Thị Minh Khai');
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'wrong-password');
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'new-password-123');
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'new-password-123');
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Mật khẩu hiện tại không đúng.');
    expect(alert).not.toHaveTextContent('Current password is incorrect');
    expect(refreshCount).toBe(1);
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).endsWith('/api/auth/logout')),
    ).toHaveLength(0);
    expect(getAccessToken()).toBe('profile-access-token');
    expect(screen.getByRole('heading', { name: 'Hồ sơ' })).toBeInTheDocument();
  });

  it('validates display name and password confirmation before submitting', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        return createRefreshResponse();
      }
      if (url.endsWith('/api/users/me') && init?.method === 'GET') {
        return createJsonResponse(profile);
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();
    await screen.findByText('Nguyễn Thị Minh Khai');

    await user.clear(screen.getByLabelText('Chỉnh sửa tên hiển thị'));
    await user.click(screen.getByRole('button', { name: 'Lưu tên hiển thị' }));
    expect(screen.getByText('Vui lòng nhập tên hiển thị.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'current-password');
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'short');
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'short');
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(screen.getByText('Mật khẩu mới phải có ít nhất 8 ký tự.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Mật khẩu mới'));
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'new-password-123');
    await user.clear(screen.getByLabelText('Xác nhận mật khẩu mới'));
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'different-password');
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(screen.getByText('Mật khẩu xác nhận không khớp.')).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).endsWith('/api/users/me/password')),
    ).toHaveLength(0);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Hồ sơ' })).toBeInTheDocument();
    });
  });

  it('shows the username when no display name is set and can reveal a password', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        return createRefreshResponse();
      }
      if (url.endsWith('/api/users/me')) {
        return createJsonResponse({ ...profile, displayName: null });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();

    expect(await screen.findByRole('heading', { name: 'alice' })).toBeInTheDocument();
    const currentPassword = screen.getByLabelText('Mật khẩu hiện tại');
    const newPassword = screen.getByLabelText('Mật khẩu mới');
    expect(currentPassword).toHaveAttribute('type', 'password');

    await user.click(screen.getAllByRole('button', { name: 'Hiện mật khẩu' })[0]);

    expect(currentPassword).toHaveAttribute('type', 'text');
    expect(newPassword).toHaveAttribute('type', 'password');
  });
});
