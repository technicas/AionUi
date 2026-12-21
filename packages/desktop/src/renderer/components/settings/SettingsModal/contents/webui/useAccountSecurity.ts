/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Form, Message } from '@arco-design/web-react';
import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { webui } from '@/common/adapter/ipcBridge';
import { useOptionalAuth } from '@/renderer/hooks/context/AuthContext';
import { mapChangePasswordError, mapChangeUsernameError } from '@/renderer/utils/webui/webuiAuthErrors';
import { setPostAuthLoginNotice, setPostRenameLoginHint } from '@/renderer/utils/webui/postRenameLoginHint';
import { updateRememberedUsernameAfterRename } from '@/renderer/utils/webui/rememberedLogin';
import { useAuthQrState, type AuthQrState } from './useAuthQrState';
import type { ChangeUsernameStep } from './ChangeUsernameModal';
import type { ChangePasswordStep } from './ChangePasswordModal';

type UseAccountSecurityOptions = {
  authMode: boolean;
  currentUsername: string;
  qrActive: boolean;
  qrBaseUrl: string | null;
};

export type AccountSecurityState = {
  authQr: AuthQrState;
  copy: (text: string) => void;
  // Username modal
  usernameForm: ReturnType<typeof Form.useForm>[0];
  usernameModalVisible: boolean;
  usernameModalStep: ChangeUsernameStep;
  reloginUsername: string;
  usernameLoading: boolean;
  reloginNavigating: boolean;
  usernameBanner: string | null;
  openUsernameModal: () => void;
  cancelUsernameModal: () => void;
  submitUsername: () => void;
  goToLoginFromUsername: () => void;
  clearUsernameBanner: () => void;
  // Password modal
  passwordForm: ReturnType<typeof Form.useForm>[0];
  passwordModalVisible: boolean;
  passwordStep: ChangePasswordStep;
  passwordLoading: boolean;
  passwordReloginNavigating: boolean;
  passwordBanner: string | null;
  openPasswordModal: () => void;
  cancelPasswordModal: () => void;
  submitPasswordChange: () => void;
  goToLoginFromPassword: () => void;
  clearPasswordBanner: () => void;
};

const focusField = (id: string) => {
  const input = document.getElementById(id) as HTMLInputElement | null;
  input?.focus();
};

export function useAccountSecurity({
  authMode,
  currentUsername,
  qrActive,
  qrBaseUrl,
}: UseAccountSecurityOptions): AccountSecurityState {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const auth = useOptionalAuth();

  const [usernameForm] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [qrPasswordForm] = Form.useForm();

  const [usernameModalVisible, setUsernameModalVisible] = useState(false);
  const [usernameModalStep, setUsernameModalStep] = useState<ChangeUsernameStep>('form');
  const [reloginUsername, setReloginUsername] = useState('');
  const [usernameLoading, setUsernameLoading] = useState(false);
  const [reloginNavigating, setReloginNavigating] = useState(false);
  const [usernameBanner, setUsernameBanner] = useState<string | null>(null);
  const usernameSubmittingRef = useRef(false);
  const reloginNavigatingRef = useRef(false);

  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [passwordStep, setPasswordStep] = useState<ChangePasswordStep>('form');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordReloginNavigating, setPasswordReloginNavigating] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<string | null>(null);
  const passwordSubmittingRef = useRef(false);
  const passwordReloginNavigatingRef = useRef(false);

  const authQrRef = useRef<{ clear: () => void } | null>(null);
  const sessionInvalidatedPromiseRef = useRef<Promise<void> | null>(null);

  const handleSessionInvalidated = useCallback((): Promise<void> => {
    if (sessionInvalidatedPromiseRef.current) return sessionInvalidatedPromiseRef.current;
    const run = (async () => {
      authQrRef.current?.clear();
      setUsernameModalVisible(false);
      setUsernameModalStep('form');
      setUsernameBanner(null);
      usernameForm.resetFields();
      setPasswordModalVisible(false);
      setPasswordStep('form');
      setPasswordBanner(null);
      passwordForm.resetFields();
      auth?.clearAuthCache();
      await auth?.logout();
      navigate('/login', { replace: true });
    })();
    sessionInvalidatedPromiseRef.current = run;
    return run;
  }, [auth, navigate, passwordForm, usernameForm]);

  const authQr = useAuthQrState({
    active: qrActive,
    baseUrl: qrBaseUrl,
    form: qrPasswordForm,
    t: (key) => t(key),
    onSessionInvalidated: handleSessionInvalidated,
  });
  authQrRef.current = { clear: authQr.clear };

  const copy = useCallback(
    (text: string) => {
      void navigator.clipboard.writeText(text);
      Message.success(t('common.copySuccess'));
    },
    [t]
  );

  const openUsernameModal = useCallback(() => {
    setPasswordModalVisible(false);
    authQr.closeConfirm();
    usernameForm.resetFields();
    usernameForm.setFields({ newUsername: { error: undefined }, currentPassword: { error: undefined } });
    usernameForm.setFieldsValue({ newUsername: currentUsername, currentPassword: '' });
    setUsernameModalStep('form');
    setReloginUsername('');
    setUsernameBanner(null);
    setUsernameModalVisible(true);
  }, [authQr, currentUsername, usernameForm]);

  const cancelUsernameModal = useCallback(() => {
    if (usernameModalStep === 'relogin' || usernameLoading) return;
    setUsernameModalVisible(false);
    usernameForm.resetFields();
    usernameForm.setFields({ newUsername: { error: undefined }, currentPassword: { error: undefined } });
    setUsernameBanner(null);
    setUsernameModalStep('form');
  }, [usernameForm, usernameLoading, usernameModalStep]);

  const submitUsername = useCallback(async () => {
    if (usernameSubmittingRef.current) return;
    let values: Record<string, unknown>;
    try {
      values = (await usernameForm.validate()) as Record<string, unknown>;
    } catch {
      return;
    }
    const rawNewUsername = typeof values.newUsername === 'string' ? values.newUsername : '';
    const newUsername = rawNewUsername.trim();
    if (!authMode || newUsername === currentUsername) {
      return;
    }
    usernameSubmittingRef.current = true;
    setUsernameLoading(true);
    setUsernameBanner(null);
    try {
      const currentPassword = typeof values.currentPassword === 'string' ? values.currentPassword : '';
      const result = await webui.changeUsernameAuth.invoke({ currentPassword, newUsername });
      const nextUsername = result?.username ?? newUsername;
      if (nextUsername === currentUsername) {
        Message.info(t('settings.webui.usernameSameAsCurrent'));
        setUsernameModalVisible(false);
        usernameForm.resetFields();
        return;
      }
      usernameForm.resetFields();
      authQr.clear();
      setReloginUsername(nextUsername);
      setUsernameModalStep('relogin');
    } catch (err) {
      const mapped = mapChangeUsernameError(err, (key) => t(key));
      if (mapped.target === 'session') {
        await handleSessionInvalidated();
        return;
      }
      if (mapped.target === 'currentPassword') {
        usernameForm.setFieldsValue({ currentPassword: '' });
        usernameForm.setFields({ currentPassword: { error: { message: mapped.message } } });
        focusField('webui-username-form-currentPassword_input');
        return;
      }
      if (mapped.target === 'newUsername') {
        usernameForm.setFields({ newUsername: { error: { message: mapped.message } } });
        focusField('webui-username-form-newUsername_input');
        return;
      }
      setUsernameBanner(mapped.message);
    } finally {
      usernameSubmittingRef.current = false;
      setUsernameLoading(false);
    }
  }, [authMode, authQr, currentUsername, handleSessionInvalidated, t, usernameForm]);

  const goToLoginFromUsername = useCallback(async () => {
    if (reloginNavigatingRef.current) return;
    reloginNavigatingRef.current = true;
    setReloginNavigating(true);
    try {
      const nextUsername = reloginUsername;
      setPostRenameLoginHint(nextUsername);
      updateRememberedUsernameAfterRename(nextUsername);
      authQr.clear();
      usernameForm.resetFields();
      setUsernameModalVisible(false);
      setUsernameModalStep('form');
      auth?.clearAuthCache();
      await auth?.logout();
      navigate('/login', { replace: true });
    } finally {
      reloginNavigatingRef.current = false;
      setReloginNavigating(false);
    }
  }, [auth, authQr, navigate, reloginUsername, usernameForm]);

  const openPasswordModal = useCallback(() => {
    setUsernameModalVisible(false);
    authQr.closeConfirm();
    passwordForm.resetFields();
    passwordForm.setFields({
      currentPassword: { error: undefined },
      newPassword: { error: undefined },
      confirmPassword: { error: undefined },
    });
    setPasswordStep('form');
    setPasswordBanner(null);
    setPasswordModalVisible(true);
  }, [authQr, passwordForm]);

  const cancelPasswordModal = useCallback(() => {
    if (passwordStep === 'relogin' || passwordLoading) return;
    setPasswordModalVisible(false);
    passwordForm.resetFields();
    passwordForm.setFields({
      currentPassword: { error: undefined },
      newPassword: { error: undefined },
      confirmPassword: { error: undefined },
    });
    setPasswordBanner(null);
    setPasswordStep('form');
  }, [passwordForm, passwordLoading, passwordStep]);

  const submitPasswordChange = useCallback(async () => {
    if (passwordSubmittingRef.current) return;
    let values: Record<string, unknown>;
    try {
      values = (await passwordForm.validate()) as Record<string, unknown>;
    } catch {
      return;
    }
    const currentPassword = typeof values.currentPassword === 'string' ? values.currentPassword : '';
    const newPassword = typeof values.newPassword === 'string' ? values.newPassword : '';
    passwordSubmittingRef.current = true;
    setPasswordLoading(true);
    setPasswordBanner(null);
    try {
      await webui.changePasswordAuth.invoke({ currentPassword, newPassword });
      passwordForm.resetFields();
      authQr.clear();
      setPasswordStep('relogin');
    } catch (err) {
      const mapped = mapChangePasswordError(err, (key) => t(key));
      if (mapped.target === 'session') {
        await handleSessionInvalidated();
        return;
      }
      if (mapped.target === 'currentPassword') {
        passwordForm.setFieldsValue({ currentPassword: '' });
        passwordForm.setFields({ currentPassword: { error: { message: mapped.message } } });
        focusField('webui-password-form-currentPassword_input');
        return;
      }
      if (mapped.target === 'newPassword') {
        passwordForm.setFields({ newPassword: { error: { message: mapped.message } } });
        focusField('webui-password-form-newPassword_input');
        return;
      }
      setPasswordBanner(mapped.message);
    } finally {
      passwordSubmittingRef.current = false;
      setPasswordLoading(false);
    }
  }, [authQr, handleSessionInvalidated, passwordForm, t]);

  const goToLoginFromPassword = useCallback(async () => {
    if (passwordReloginNavigatingRef.current) return;
    passwordReloginNavigatingRef.current = true;
    setPasswordReloginNavigating(true);
    try {
      setPostAuthLoginNotice('password');
      authQr.clear();
      passwordForm.resetFields();
      setPasswordModalVisible(false);
      setPasswordStep('form');
      auth?.clearAuthCache();
      await auth?.logout();
      navigate('/login', { replace: true });
    } finally {
      passwordReloginNavigatingRef.current = false;
      setPasswordReloginNavigating(false);
    }
  }, [auth, authQr, navigate, passwordForm]);

  return {
    authQr,
    copy,
    usernameForm,
    usernameModalVisible,
    usernameModalStep,
    reloginUsername,
    usernameLoading,
    reloginNavigating,
    usernameBanner,
    openUsernameModal,
    cancelUsernameModal,
    submitUsername: () => void submitUsername(),
    goToLoginFromUsername: () => void goToLoginFromUsername(),
    clearUsernameBanner: () => setUsernameBanner(null),
    passwordForm,
    passwordModalVisible,
    passwordStep,
    passwordLoading,
    passwordReloginNavigating,
    passwordBanner,
    openPasswordModal,
    cancelPasswordModal,
    submitPasswordChange: () => void submitPasswordChange(),
    goToLoginFromPassword: () => void goToLoginFromPassword(),
    clearPasswordBanner: () => setPasswordBanner(null),
  };
}
