/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useAuth: () => ({
    status: 'unauthenticated',
    login: mocks.login,
    logout: vi.fn(),
    refresh: vi.fn(),
    clearAuthCache: vi.fn(),
    user: null,
    ready: true,
  }),
}));

vi.mock('@/renderer/services/i18n', () => ({
  changeLanguage: vi.fn().mockResolvedValue(undefined),
}));

import LoginPage from '@/renderer/pages/login';
import {
  consumePostRenameLoginHint,
  resetPostRenameLoginHintForTest,
  setPostAuthLoginNotice,
  setPostRenameLoginHint,
} from '@/renderer/utils/webui/postRenameLoginHint';
import { REMEMBERED_PASSWORD_KEY, REMEMBERED_USERNAME_KEY, obfuscate } from '@/renderer/utils/webui/rememberedLogin';

beforeEach(() => {
  mocks.login.mockReset();
  mocks.navigate.mockReset();
  localStorage.clear();
  resetPostRenameLoginHintForTest();
});

afterEach(() => {
  cleanup();
});

describe('LoginPage post-rename hint', () => {
  it('prefills the new username, shows the relogin notice, focuses the password field and consumes the hint', async () => {
    setPostRenameLoginHint('admin2');
    render(<LoginPage />);

    const username = screen.getByLabelText('login.username') as HTMLInputElement;
    expect(username.value).toBe('admin2');
    expect(screen.getByText('login.reloginNotice')).toBeInTheDocument();
    const password = screen.getByLabelText('login.password') as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(password));
    expect(consumePostRenameLoginHint()).toBeNull();

    cleanup();
    render(<LoginPage />);
    expect((screen.getByLabelText('login.username') as HTMLInputElement).value).toBe('');
    expect(screen.queryByText('login.reloginNotice')).not.toBeInTheDocument();
  });

  it('shows the password relogin notice without prefilling a username', async () => {
    setPostAuthLoginNotice('password');
    render(<LoginPage />);

    expect(screen.getByText('login.passwordReloginNotice')).toBeInTheDocument();
    expect(screen.queryByText('login.reloginNotice')).not.toBeInTheDocument();
    expect((screen.getByLabelText('login.username') as HTMLInputElement).value).toBe('');
    const password = screen.getByLabelText('login.password') as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(password));
  });

  it('keeps the existing remember-me prefill and username focus when no hint exists', async () => {
    localStorage.setItem('rememberMe', 'true');
    localStorage.setItem(REMEMBERED_USERNAME_KEY, obfuscate('remembered-user'));
    localStorage.setItem(REMEMBERED_PASSWORD_KEY, obfuscate('remembered-pass'));
    render(<LoginPage />);

    const username = screen.getByLabelText('login.username') as HTMLInputElement;
    const password = screen.getByLabelText('login.password') as HTMLInputElement;
    await waitFor(() => expect(username.value).toBe('remembered-user'));
    expect(password.value).toBe('remembered-pass');
    await waitFor(() => expect(document.activeElement).toBe(username));
    expect(screen.queryByText('login.reloginNotice')).not.toBeInTheDocument();
  });
});
