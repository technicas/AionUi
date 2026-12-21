/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IProvider } from '@/common/config/storage';

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  onChange: vi.fn(),
  onSubmit: vi.fn(),
  protocolReset: vi.fn(),
  mutate: vi.fn(),
  modelListArgs: [] as unknown[][],
  protocolOptions: [] as Array<{ extra_headers?: Record<string, string> } | undefined>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

vi.mock('@/common/utils/extraHeaders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/common/utils/extraHeaders')>();
  return { ...actual, EXTRA_HEADERS_UI_ENABLED: false };
});

vi.mock('@/renderer/components/base/AionModal', () => ({
  default: ({
    visible,
    children,
    onOk,
    okText,
  }: {
    visible: boolean;
    children: React.ReactNode;
    onOk?: () => void;
    okText?: React.ReactNode;
  }) =>
    visible ? (
      <div role='dialog'>
        {children}
        <button type='button' onClick={onOk}>
          {okText}
        </button>
      </div>
    ) : null,
}));

vi.mock('@/renderer/components/agent/ThemedLogo', () => ({
  ProviderLogo: () => <span data-testid='provider-logo' />,
  ThemedLogo: () => null,
}));

vi.mock('@icon-park/react', () => ({
  DeleteFour: () => <span aria-hidden='true'>delete</span>,
  Info: () => <span aria-hidden='true'>info</span>,
  Loading: () => <span aria-hidden='true'>loading</span>,
  Plus: () => <span aria-hidden='true'>plus</span>,
  PreviewClose: () => <span aria-hidden='true'>eye-off</span>,
  PreviewOpen: () => <span aria-hidden='true'>eye-on</span>,
  Refresh: () => <span aria-hidden='true'>refresh</span>,
  Search: () => <span aria-hidden='true'>search</span>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    mode: {
      fetchModelList: { invoke: vi.fn() },
    },
  },
}));

vi.mock('@/common/utils', () => ({
  uuid: () => 'provider-id',
}));

vi.mock('@renderer/hooks/agent/useModeModeList', () => ({
  default: (...args: unknown[]) => {
    mocks.modelListArgs.push(args);
    return {
      data: { models: [{ label: 'deepseek-flash', value: 'deepseek-flash' }] },
      error: null,
      isLoading: false,
      mutate: mocks.mutate,
    };
  },
}));

vi.mock('@renderer/hooks/system/useProtocolDetection', () => ({
  default: (_url: string, _key: string, options?: { extra_headers?: Record<string, string> }) => {
    mocks.protocolOptions.push(options);
    return {
      isDetecting: false,
      reset: mocks.protocolReset,
      result: null,
    };
  },
}));

type Option = { label?: React.ReactNode; value: string };
type SelectProps = {
  children?: React.ReactNode;
  mode?: 'multiple';
  onChange?: (value: string | string[]) => void;
  options?: Array<Option | string>;
  value?: string | string[];
};
function MockSelect({ children, mode, onChange, options = [], value }: SelectProps) {
  const optionValues = [
    ...options.map((option) => (typeof option === 'string' ? option : option.value)),
    ...React.Children.toArray(children).map((child) =>
      React.isValidElement(child) ? String((child.props as { value?: unknown }).value ?? '') : ''
    ),
  ];
  const optionSet = new Set(optionValues);
  const testId =
    mode === 'multiple'
      ? 'model-select'
      : optionSet.has('accessKey')
        ? 'bedrock-auth-select'
        : optionSet.has('us-east-1')
          ? 'bedrock-region-select'
          : optionSet.has('custom')
            ? 'platform-select'
            : 'generic-select';
  return (
    <select
      data-testid={testId}
      multiple={mode === 'multiple'}
      value={mode === 'multiple' ? (Array.isArray(value) ? value : []) : typeof value === 'string' ? value : ''}
      onChange={(event) => {
        if (mode === 'multiple') {
          onChange?.(Array.from(event.currentTarget.selectedOptions, (option) => option.value));
          return;
        }
        onChange?.(event.currentTarget.value);
      }}
    >
      {options.map((option) => {
        const normalized = typeof option === 'string' ? { label: option, value: option } : option;
        return (
          <option key={normalized.value} value={normalized.value}>
            {typeof normalized.label === 'string' ? normalized.label : normalized.value}
          </option>
        );
      })}
      {children}
    </select>
  );
}

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Form: actual.Form,
    Input: actual.Input,
    InputNumber: actual.InputNumber,
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Message: {
      ...actual.Message,
      error: vi.fn(),
      success: vi.fn(),
      useMessage: () => [{ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }, null],
    },
    Select: Object.assign(MockSelect, {
      Option: ({ children, value }: { children?: React.ReactNode; value: string }) => (
        <option value={value}>{typeof children === 'string' ? children : value}</option>
      ),
    }),
    Switch: ({ checked, onChange }: { checked?: boolean; onChange?: (checked: boolean) => void }) => (
      <button type='button' role='switch' aria-checked={checked} onClick={() => onChange?.(!checked)}>
        switch
      </button>
    ),
    Tag: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  };
});

import AddPlatformModal from '@/renderer/pages/settings/components/AddPlatformModal';
import EditModeModal from '@/renderer/pages/settings/components/EditModeModal';

const provider = (overrides: Partial<IProvider> = {}): IProvider => ({
  id: 'provider-1',
  platform: 'custom',
  name: 'Custom provider',
  api_key: 'test-key',
  base_url: 'https://api.example.com/v1',
  models: ['deepseek-flash'],
  ...overrides,
});

const chooseModel = () => {
  const modelSelect = screen.getByTestId('model-select') as HTMLSelectElement;
  Array.from(modelSelect.options).forEach((option) => {
    option.selected = option.value === 'deepseek-flash';
  });
  fireEvent.change(modelSelect);
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.modelListArgs.length = 0;
  mocks.protocolOptions.length = 0;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches: false,
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
    writable: true,
  });
});

afterEach(() => {
  cleanup();
});

describe('extraHeaders UI compile-time switch off', () => {
  it('hides the section in AddPlatformModal and omits extra_headers from the payload', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );
    await waitFor(() => expect(screen.getByTestId('model-select')).toBeInTheDocument());
    expect(screen.queryByTestId('provider-extra-headers')).not.toBeInTheDocument();
    chooseModel();
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));
    await waitFor(() => expect(mocks.onSubmit).toHaveBeenCalled());
    const submitted = mocks.onSubmit.mock.calls[0][0] as IProvider;
    expect('extra_headers' in submitted).toBe(false);
  });

  it('hides the section in EditModeModal and omits extra_headers from the payload', async () => {
    render(
      <EditModeModal
        data={provider({ extra_headers: { 'x-old': 'v' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'common.save' })).toBeInTheDocument());
    expect(screen.queryByTestId('provider-extra-headers')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    await waitFor(() => expect(mocks.onChange).toHaveBeenCalled());
    const updated = mocks.onChange.mock.calls[0][0] as IProvider;
    expect('extra_headers' in updated).toBe(false);
  });

  it('does not forward saved headers to fetch-models or detect-protocol while the switch is off', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );
    await waitFor(() => expect(screen.getByTestId('model-select')).toBeInTheDocument());
    expect(mocks.modelListArgs.at(-1)?.[5]).toBeUndefined();
    expect(mocks.protocolOptions.at(-1)?.extra_headers).toBeUndefined();
    cleanup();

    render(
      <EditModeModal
        data={provider({ extra_headers: { 'x-old': 'v' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'common.save' })).toBeInTheDocument());
    expect(mocks.modelListArgs.at(-1)?.[5]).toBeUndefined();
  });
});
