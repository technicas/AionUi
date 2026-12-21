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
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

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
  PreviewOpen: () => <span aria-hidden='true'>vision</span>,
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
  default: () => ({
    data: { models: [{ label: 'deepseek-flash', value: 'deepseek-flash' }] },
    error: null,
    isLoading: false,
    mutate: mocks.mutate,
  }),
}));

vi.mock('@renderer/hooks/system/useProtocolDetection', () => ({
  default: () => ({
    isDetecting: false,
    reset: mocks.protocolReset,
    result: null,
  }),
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
  return (
    <select
      data-testid={mode === 'multiple' ? 'model-select' : 'platform-select'}
      multiple={mode === 'multiple'}
      value={mode === 'multiple' ? (Array.isArray(value) ? value : []) : typeof value === 'string' ? value : ''}
      onChange={(event) => {
        if (mode === 'multiple') {
          const selected = Array.from(event.currentTarget.selectedOptions, (option) => option.value);
          onChange?.(selected);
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
function MockOption({ children, value }: { children?: React.ReactNode; value: string }) {
  return <option value={value}>{typeof children === 'string' ? children : value}</option>;
}

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Form: actual.Form,
    Input: actual.Input,
    InputNumber: actual.InputNumber,
    Message: {
      ...actual.Message,
      error: vi.fn(),
      success: vi.fn(),
      useMessage: () => [{ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }, null],
    },
    Select: Object.assign(MockSelect, { Option: MockOption }),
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

const contextWindowInput = () => screen.getByPlaceholderText('settings.contextWindowPlaceholder') as HTMLInputElement;

const chooseModel = () => {
  const modelSelect = screen.getByTestId('model-select') as HTMLSelectElement;
  Array.from(modelSelect.options).forEach((option) => {
    option.selected = option.value === 'deepseek-flash';
  });
  fireEvent.change(modelSelect);
};

beforeEach(() => {
  vi.clearAllMocks();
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

describe('provider context window field (REQ-041)', () => {
  it('submits context_limit from the add-provider form', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );

    await waitFor(() => expect(screen.getByTestId('model-select')).toBeInTheDocument());
    chooseModel();
    fireEvent.change(contextWindowInput(), { target: { value: '1000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ context_limit: 1_000_000 }));
    });
    expect(mocks.close).toHaveBeenCalled();
  });

  it('omits context_limit from the add-provider payload when left blank', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );

    await waitFor(() => expect(screen.getByTestId('model-select')).toBeInTheDocument());
    chooseModel();
    expect(contextWindowInput().value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => expect(mocks.onSubmit).toHaveBeenCalled());
    const submitted = mocks.onSubmit.mock.calls[0][0] as IProvider;
    expect(submitted).not.toHaveProperty('context_limit');
    expect(submitted.context_limit).toBeUndefined();
  });

  it('clamps out-of-range input to the InputNumber bounds (1,000..10,000,000)', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );

    await waitFor(() => expect(screen.getByTestId('model-select')).toBeInTheDocument());
    chooseModel();
    fireEvent.change(contextWindowInput(), { target: { value: '500' } });
    await waitFor(() => expect(contextWindowInput().value).toBe('1000'));
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ context_limit: 1_000 }));
    });
  });

  it('prefills and returns context_limit when editing a provider', async () => {
    render(
      <EditModeModal
        data={provider({ context_limit: 1_000_000 })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );

    await waitFor(() => expect(contextWindowInput().value).toBe('1000000'));
    fireEvent.change(contextWindowInput(), { target: { value: '2000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(mocks.onChange).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'provider-1', context_limit: 2_000_000, models: ['deepseek-flash'] })
      );
    });
  });

  it('omits context_limit when editing a provider without one and leaving the field blank', async () => {
    render(
      <EditModeModal
        data={provider()}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );

    await waitFor(() => expect(contextWindowInput().value).toBe(''));
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => expect(mocks.onChange).toHaveBeenCalled());
    const updated = mocks.onChange.mock.calls[0][0] as IProvider;
    expect(updated).not.toHaveProperty('context_limit');
  });

  it('blocks clearing an existing context_limit in the edit form', async () => {
    render(
      <EditModeModal
        data={provider({ context_limit: 1_000_000 })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );

    await waitFor(() => expect(contextWindowInput().value).toBe('1000000'));
    fireEvent.change(contextWindowInput(), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(screen.getByText('settings.contextWindowClearUnsupported')).toBeInTheDocument();
    });
    expect(mocks.onChange).not.toHaveBeenCalled();
  });
});
