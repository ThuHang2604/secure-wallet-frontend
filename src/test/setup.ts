import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { clearAccessToken } from '../features/auth/tokenStore';

afterEach(() => {
  cleanup();
  clearAccessToken();
});
