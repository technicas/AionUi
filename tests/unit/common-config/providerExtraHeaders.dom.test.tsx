/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type PropsWithChildren } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IProvider } from '@/common/config/storage';
import type { ExtraHeaderRow } from '@/common/utils/extraHeaders';
import zhSettings from '@/renderer/services/i18n/locales/zh-CN/settings.json';

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  onChange: vi.fn(),
  onSubmit: vi.fn(),
  protocolReset: vi.fn(),
  mutate: vi.fn(),
  fetchModelList: vi.fn(),
  modelListArgs: [] as unknown[][],
  protocolOptions: [] as Array<{ extra_headers?: Record<string, string> } | undefined>,
}));

const zh = zhSettings as Record<string, string>;

const translate = (key: string, options?: Record<string, unknown>): string => {
  const base =
    key.startsWith('settings.') && typeof zh[key.slice('settings.'.length)] === 'string'
      ? zh[key.slice('settings.'.length)]
      : ((options?.defaultValue as string | undefined) ?? key);
  return base.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: translate }),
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
  PreviewOpen: () => <span aria-hidden='true'>eye-on</span>,
  Refresh: () => <span aria-hidden='true'>refresh</span>,
  Search: () => <span aria-hidden='true'>search</span>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    mode: {
      fetchModelList: { invoke: mocks.fetchModelList },
      detectProtocol: { invoke: vi.fn() },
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

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  const ModalForm = actual.Form;
  return {
    ...actual,
    Form: ModalForm,
    Input: actual.Input,
    InputNumber: actual.InputNumber,
    Tooltip: ({ children }: PropsWithChildren<{ content?: React.ReactNode }>) => <>{children}</>,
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

import { Form } from '@arco-design/web-react';
import ProviderExtraHeaders from '@/renderer/pages/settings/components/ProviderExtraHeaders';
import AddPlatformModal from '@/renderer/pages/settings/components/AddPlatformModal';
import EditModeModal from '@/renderer/pages/settings/components/EditModeModal';
import { rowsToRecord } from '@/common/utils/extraHeaders';

const provider = (overrides: Partial<IProvider> = {}): IProvider => ({
  id: 'provider-1',
  platform: 'custom',
  name: 'Custom provider',
  api_key: 'test-key',
  base_url: 'https://api.example.com/v1',
  models: ['deepseek-flash'],
  ...overrides,
});

const rowsFixture = (names: string[]): ExtraHeaderRow[] =>
  names.map((name, index) => ({ id: `row-${index}`, name, value: `v-${index}` }));

const Harness: React.FC<{
  initialRows?: ExtraHeaderRow[];
  onRowsChange?: (rows: ExtraHeaderRow[] | undefined) => void;
  onValidate?: (result: { ok: boolean; values?: Record<string, unknown>; error?: unknown }) => void;
}> = ({ initialRows, onRowsChange, onValidate }) => {
  const [form] = Form.useForm();
  React.useEffect(() => {
    if (initialRows) form.setFieldsValue({ extra_headers: initialRows });
  }, [form, initialRows]);
  return (
    <Form
      form={form}
      onValuesChange={(_changed, all) => onRowsChange?.((all as { extra_headers?: ExtraHeaderRow[] }).extra_headers)}
    >
      <ProviderExtraHeaders />
      <button
        type='button'
        data-testid='validate-btn'
        onClick={() => {
          form
            .validate()
            .then((values) => onValidate?.({ ok: true, values: values as Record<string, unknown> }))
            .catch((error) => onValidate?.({ ok: false, error }));
        }}
      >
        validate
      </button>
    </Form>
  );
};

const nameInputs = () => screen.getAllByPlaceholderText(zh.extraHeadersNamePlaceholder) as HTMLInputElement[];
const valueInputs = () => screen.getAllByPlaceholderText(zh.extraHeadersValuePlaceholder) as HTMLInputElement[];
const addButton = () => screen.getByTestId('extra-headers-add');
const removeButtons = () => screen.getAllByTestId('extra-header-remove');
const clickAdd = () => fireEvent.click(addButton());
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
  mocks.fetchModelList.mockResolvedValue({ models: [] });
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

describe('ProviderExtraHeaders component', () => {
  it('renders the empty state with help text and no rows', () => {
    render(<Harness />);
    expect(screen.getByTestId('provider-extra-headers')).toBeInTheDocument();
    expect(screen.getByTestId('extra-headers-empty')).toHaveTextContent(zh.extraHeadersEmpty);
    expect(addButton()).toBeInTheDocument();
    expect(screen.queryByTestId('extra-header-row')).not.toBeInTheDocument();
    expect(screen.getByText(zh.extraHeadersScope)).toBeInTheDocument();
    expect(screen.getByText(zh.extraHeadersReservedHint)).toBeInTheDocument();
    expect(screen.getByText(zh.extraHeadersSecurityTip)).toBeInTheDocument();
  });

  it('adds rows, moves focus to the new name input and reports rows via onChange', async () => {
    const onRowsChange = vi.fn();
    render(<Harness onRowsChange={onRowsChange} />);
    clickAdd();
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    await waitFor(() => expect(document.activeElement).toBe(nameInputs()[0]));
    clickAdd();
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(2));
    await waitFor(() => expect(document.activeElement).toBe(nameInputs()[1]));
    const lastRows = onRowsChange.mock.calls.at(-1)?.[0] as ExtraHeaderRow[];
    expect(lastRows).toHaveLength(2);
    expect(screen.getByTestId('extra-headers-count')).toHaveTextContent('2 个请求头');
  });

  it('keeps non-sensitive headers plain with no badge, eye, or auth hint', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'x-tenant-id' } });
    expect(valueInputs()[0].getAttribute('type')).toBe('text');
    expect(screen.queryByLabelText(zh.extraHeadersSensitiveHint)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zh.extraHeadersShowValue })).not.toBeInTheDocument();
    expect(screen.queryByTestId('extra-header-auth-hint')).not.toBeInTheDocument();
  });

  it('masks sensitive values, toggles reveal locally, and clears reveal when renamed', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'x-api-key' } });
    expect(valueInputs()[0].getAttribute('type')).toBe('password');
    const badge = screen.getByLabelText(zh.extraHeadersSensitiveHint);
    expect(badge).toHaveAttribute('title', zh.extraHeadersSensitiveHint);
    expect(badge).toHaveTextContent(zh.extraHeadersSensitiveTag);
    const eye = screen.getByRole('button', { name: zh.extraHeadersShowValue });
    expect(eye).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(eye);
    expect(valueInputs()[0].getAttribute('type')).toBe('text');
    const hide = screen.getByRole('button', { name: zh.extraHeadersHideValue });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(hide);
    expect(valueInputs()[0].getAttribute('type')).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: zh.extraHeadersShowValue }));
    expect(valueInputs()[0].getAttribute('type')).toBe('text');

    fireEvent.change(nameInputs()[0], { target: { value: 'x-custom' } });
    expect(valueInputs()[0].getAttribute('type')).toBe('text');
    expect(screen.queryByLabelText(zh.extraHeadersSensitiveHint)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zh.extraHeadersShowValue })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zh.extraHeadersHideValue })).not.toBeInTheDocument();
    // Renaming back to sensitive must start masked again.
    fireEvent.change(nameInputs()[0], { target: { value: 'Authorization' } });
    expect(valueInputs()[0].getAttribute('type')).toBe('password');
  });

  it('keeps the same name input focused and the full value when typing a sensitive header name (BUG-186)', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    const input = nameInputs()[0];
    input.focus();
    expect(document.activeElement).toBe(input);

    let typed = '';
    let badgeSeenAt: string | undefined;
    for (const char of 'authorization') {
      typed += char;
      // Real keystrokes land on the focused element; a remount (focus loss) drops them.
      if (document.activeElement === input) {
        fireEvent.change(input, { target: { value: typed } });
      }
      if (typed === 'auth' && screen.queryByLabelText(zh.extraHeadersSensitiveHint)) {
        badgeSeenAt = typed;
      }
    }

    expect(badgeSeenAt).toBe('auth');
    expect(nameInputs()[0]).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(nameInputs()[0].value).toBe('authorization');
  });

  it('submits the full authorization header name after character-by-character typing', async () => {
    const onValidate = vi.fn();
    render(<Harness onValidate={onValidate} />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    const nameInput = nameInputs()[0];
    nameInput.focus();
    let typed = '';
    for (const char of 'authorization') {
      typed += char;
      if (document.activeElement === nameInput) {
        fireEvent.change(nameInput, { target: { value: typed } });
      }
    }
    fireEvent.change(valueInputs()[0], { target: { value: 'Bearer topsecret123' } });
    fireEvent.click(screen.getByTestId('validate-btn'));
    await waitFor(() => expect(onValidate).toHaveBeenCalledWith(expect.objectContaining({ ok: true })));
    const values = onValidate.mock.calls.at(-1)?.[0]?.values as { extra_headers: ExtraHeaderRow[] };
    expect(rowsToRecord(values.extra_headers)).toEqual({ authorization: 'Bearer topsecret123' });
  });

  it('never echoes a sensitive value in titles, aria-labels, or text nodes', async () => {
    const { container } = render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'x-api-key' } });
    fireEvent.change(valueInputs()[0], { target: { value: 'sk-secret-123' } });
    const secret = 'sk-secret-123';
    expect(container.textContent ?? '').not.toContain(secret);
    for (const element of Array.from(container.querySelectorAll('[title], [aria-label]'))) {
      expect(element.getAttribute('title') ?? '').not.toContain(secret);
      expect(element.getAttribute('aria-label') ?? '').not.toContain(secret);
    }
    expect(screen.getByTestId('extra-header-remove')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('x-api-key')
    );
  });

  it('shows immediate value errors with aria wiring and clears them when fixed', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'x-test' } });
    fireEvent.change(valueInputs()[0], { target: { value: '中文' } });
    const error = screen.getByTestId('extra-header-value-error');
    expect(error.textContent).toBe(zh.extraHeadersErrValueInvalid);
    expect(valueInputs()[0]).toHaveAttribute('aria-invalid', 'true');
    expect(valueInputs()[0]).toHaveAttribute('aria-describedby', error.id);
    expect(error).not.toHaveAttribute('aria-live');

    fireEvent.change(valueInputs()[0], { target: { value: 'abc' } });
    expect(screen.queryByTestId('extra-header-value-error')).not.toBeInTheDocument();
    expect(valueInputs()[0]).not.toHaveAttribute('aria-invalid');
  });

  it('reports invalid, reserved and too-long names with the offending name echoed', async () => {
    const { rerender } = render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'bad header' } });
    expect(screen.getByTestId('extra-header-name-error').textContent).toBe(zh.extraHeadersErrNameInvalid);
    expect(nameInputs()[0]).toHaveAttribute('aria-invalid', 'true');
    expect(nameInputs()[0]).toHaveAttribute('aria-describedby', screen.getByTestId('extra-header-name-error').id);

    fireEvent.change(nameInputs()[0], { target: { value: 'Content-Type' } });
    expect(screen.getByTestId('extra-header-name-error').textContent).toContain('Content-Type');
    fireEvent.change(nameInputs()[0], { target: { value: 'host' } });
    expect(screen.getByTestId('extra-header-name-error').textContent).toContain('host');

    fireEvent.change(nameInputs()[0], { target: { value: 'a'.repeat(129) } });
    expect(screen.getByTestId('extra-header-name-error').textContent).toContain('128');
    rerender(<Harness />);
  });

  it('flags case-insensitive duplicates on the later row and clears after deletion', async () => {
    render(<Harness initialRows={rowsFixture(['Anthropic-Beta', 'anthropic-beta'])} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(2));
    const rows = screen.getAllByTestId('extra-header-row');
    expect(rows[0].querySelector('[data-testid="extra-header-name-error"]')).toBeNull();
    expect(rows[1].querySelector('[data-testid="extra-header-name-error"]')?.textContent).toBe(
      zh.extraHeadersErrDuplicate
    );
    fireEvent.click(rows[0].querySelector('[data-testid="extra-header-remove"]') as HTMLElement);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    expect(screen.queryByTestId('extra-header-name-error')).not.toBeInTheDocument();
  });

  it('shows three duplicate rows on the second and third rows', async () => {
    render(<Harness initialRows={rowsFixture(['x-a', 'X-A', 'x-a'])} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(3));
    const rows = screen.getAllByTestId('extra-header-row');
    expect(rows[0].querySelector('[data-testid="extra-header-name-error"]')).toBeNull();
    expect(rows[1].querySelector('[data-testid="extra-header-name-error"]')).not.toBeNull();
    expect(rows[2].querySelector('[data-testid="extra-header-name-error"]')).not.toBeNull();
  });

  it('shows required errors only after the relevant field blurs', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    // Newly added empty row: no errors.
    expect(screen.queryByTestId('extra-header-name-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('extra-header-value-error')).not.toBeInTheDocument();

    fireEvent.change(nameInputs()[0], { target: { value: 'x-a' } });
    expect(screen.queryByTestId('extra-header-value-error')).not.toBeInTheDocument();
    fireEvent.blur(valueInputs()[0]);
    expect(screen.getByTestId('extra-header-value-error').textContent).toBe(zh.extraHeadersErrValueRequired);

    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(2));
    fireEvent.change(valueInputs()[1], { target: { value: 'v' } });
    expect(screen.queryByTestId('extra-header-name-error')).not.toBeInTheDocument();
    fireEvent.blur(nameInputs()[1]);
    expect(screen.getByTestId('extra-header-name-error').textContent).toBe(zh.extraHeadersErrNameRequired);
  });

  it('shows auth override hints for overriding headers only', async () => {
    render(
      <Harness
        initialRows={rowsFixture([
          'Authorization',
          'x-api-key',
          'api-key',
          'x-goog-api-key',
          'Proxy-Authorization',
          'anthropic-beta',
        ])}
      />
    );
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(6));
    const rows = screen.getAllByTestId('extra-header-row');
    for (let index = 0; index < 5; index += 1) {
      expect(rows[index].querySelector('[data-testid="extra-header-auth-hint"]')).not.toBeNull();
    }
    expect(rows[5].querySelector('[data-testid="extra-header-auth-hint"]')).toBeNull();
  });

  it('moves focus to the next/previous row on delete and back to add when empty', async () => {
    render(<Harness initialRows={rowsFixture(['x-a', 'x-b', 'x-c'])} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(3));
    fireEvent.click(removeButtons()[1]);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(2));
    await waitFor(() => expect(document.activeElement).toBe(nameInputs()[1]));

    fireEvent.click(removeButtons()[1]);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    await waitFor(() => expect(document.activeElement).toBe(nameInputs()[0]));

    fireEvent.click(removeButtons()[0]);
    await waitFor(() => expect(screen.getByTestId('extra-headers-empty')).toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(addButton()));
  });

  it('trims name and value on blur and keeps casing', async () => {
    render(<Harness />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: '  x-A  ' } });
    fireEvent.change(valueInputs()[0], { target: { value: ' v ' } });
    fireEvent.blur(nameInputs()[0]);
    fireEvent.blur(valueInputs()[0]);
    await waitFor(() => expect(nameInputs()[0].value).toBe('x-A'));
    await waitFor(() => expect(valueInputs()[0].value).toBe('v'));
  });

  it('disables add at 50 rows and blocks validation above 50', async () => {
    const fifty = Array.from({ length: 50 }, (_, index) => ({ id: `r${index}`, name: `x-h${index}`, value: 'v' }));
    const { unmount } = render(<Harness initialRows={fifty} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(50));
    expect(addButton()).toBeDisabled();
    expect(addButton().getAttribute('title') ?? '').toContain('50');
    unmount();

    const onValidate = vi.fn();
    const fiftyOne = [...fifty, { id: 'r50', name: 'x-h50', value: 'v' }];
    render(<Harness initialRows={fiftyOne} onValidate={onValidate} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(51));
    expect(screen.getByTestId('extra-headers-too-many').textContent).toContain('50');
    fireEvent.click(screen.getByTestId('validate-btn'));
    await waitFor(() => expect(onValidate).toHaveBeenCalledWith(expect.objectContaining({ ok: false })));
  });

  it('does not count blank draft rows toward the 50-header UI limit', async () => {
    const fortyNine = rowsFixture(Array.from({ length: 49 }, (_, index) => `x-h${index}`));
    const blanks: ExtraHeaderRow[] = [
      { id: 'blank-1', name: '', value: '' },
      { id: 'blank-2', name: '   ', value: '  ' },
    ];
    const onValidate = vi.fn();
    render(<Harness initialRows={[...fortyNine, ...blanks]} onValidate={onValidate} />);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(51));
    expect(addButton()).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('validate-btn'));
    await waitFor(() => expect(onValidate).toHaveBeenLastCalledWith(expect.objectContaining({ ok: true })));
    const values = onValidate.mock.calls.at(-1)?.[0]?.values as { extra_headers: ExtraHeaderRow[] };
    expect(Object.keys(rowsToRecord(values.extra_headers))).toHaveLength(49);
  });

  it('validates and exposes accessible structure and LTR inputs', async () => {
    const { container } = render(
      <div dir='rtl'>
        <Harness initialRows={rowsFixture(['Authorization'])} />
      </div>
    );
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    const list = screen.getByRole('list', { name: zh.extraHeaders });
    expect(list).toBeInTheDocument();
    expect(screen.getByTestId('extra-header-row')).toHaveAttribute('role', 'listitem');
    expect(nameInputs()[0]).toHaveAttribute('dir', 'ltr');
    expect(valueInputs()[0]).toHaveAttribute('dir', 'ltr');
    expect(nameInputs()[0]).toHaveAttribute('aria-label', zh.extraHeadersNamePlaceholder);
    expect(valueInputs()[0]).toHaveAttribute('aria-label', zh.extraHeadersValuePlaceholder);
    // DOM order: name -> value -> eye -> remove.
    const focusables = Array.from(container.querySelectorAll('input, button')).filter(
      (element) => !element.hasAttribute('disabled')
    );
    expect(focusables.indexOf(nameInputs()[0])).toBeLessThan(focusables.indexOf(valueInputs()[0]));
    expect(focusables.indexOf(valueInputs()[0])).toBeLessThan(
      focusables.indexOf(screen.getByRole('button', { name: zh.extraHeadersShowValue }))
    );
    expect(focusables.indexOf(screen.getByRole('button', { name: zh.extraHeadersShowValue }))).toBeLessThan(
      focusables.indexOf(screen.getByTestId('extra-header-remove'))
    );
  });

  it('blocks form.validate on invalid rows and resolves valid ones with row arrays', async () => {
    const onValidate = vi.fn();
    render(<Harness onValidate={onValidate} />);
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'bad header' } });
    fireEvent.change(valueInputs()[0], { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('validate-btn'));
    await waitFor(() => expect(onValidate).toHaveBeenCalledWith(expect.objectContaining({ ok: false })));

    fireEvent.change(nameInputs()[0], { target: { value: '  x-a  ' } });
    fireEvent.change(valueInputs()[0], { target: { value: ' v ' } });
    clickAdd(); // fully empty row is allowed and dropped on serialize
    fireEvent.click(screen.getByTestId('validate-btn'));
    await waitFor(() => expect(onValidate).toHaveBeenLastCalledWith(expect.objectContaining({ ok: true })));
    const values = onValidate.mock.calls.at(-1)?.[0]?.values as { extra_headers: ExtraHeaderRow[] };
    expect(rowsToRecord(values.extra_headers)).toEqual({ 'x-a': 'v' });
  });
});

describe('ProviderExtraHeaders modal integration (default switch enabled)', () => {
  it('submits trimmed extra_headers from the add-provider form', async () => {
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
    expect(screen.getByTestId('provider-extra-headers')).toBeInTheDocument();
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'anthropic-beta' } });
    fireEvent.change(valueInputs()[0], { target: { value: 'oauth-2025-04-20' } });
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(2));
    fireEvent.change(nameInputs()[1], { target: { value: 'x-api-key' } });
    fireEvent.change(valueInputs()[1], { target: { value: 'sk-test' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          extra_headers: { 'anthropic-beta': 'oauth-2025-04-20', 'x-api-key': 'sk-test' },
        })
      );
    });
    expect(mocks.close).toHaveBeenCalled();
  });

  it('submits an empty object from the add-provider form with no rows', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));
    await waitFor(() => expect(mocks.onSubmit).toHaveBeenCalled());
    const submitted = mocks.onSubmit.mock.calls[0][0] as IProvider;
    expect(submitted.extra_headers).toEqual({});
  });

  it('hides the section on Bedrock and omits extra_headers from the payload', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );
    await waitFor(() => expect(screen.getByTestId('platform-select')).toBeInTheDocument());
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'x-keep' } });
    fireEvent.change(valueInputs()[0], { target: { value: 'v' } });

    fireEvent.change(screen.getByTestId('platform-select'), { target: { value: 'AWS-Bedrock' } });
    await waitFor(() => expect(screen.queryByTestId('provider-extra-headers')).not.toBeInTheDocument());
    // Switch Bedrock auth to profile to avoid the access-key fields.
    fireEvent.change(screen.getByTestId('bedrock-auth-select'), { target: { value: 'profile' } });
    await waitFor(() => expect(screen.getByPlaceholderText('default')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('default'), { target: { value: 'my-profile' } });
    chooseModel();
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => expect(mocks.onSubmit).toHaveBeenCalled());
    const submitted = mocks.onSubmit.mock.calls[0][0] as IProvider;
    expect('extra_headers' in submitted).toBe(false);
  });

  it('blocks submit and closes nothing when a header row is invalid', async () => {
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
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: 'bad header' } });
    fireEvent.change(valueInputs()[0], { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));

    await waitFor(() => expect(screen.getByTestId('extra-header-name-error')).toBeInTheDocument());
    expect(mocks.onSubmit).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it('prefills rows when editing and returns the serialized record', async () => {
    render(
      <EditModeModal
        data={provider({ extra_headers: { 'anthropic-beta': 'x', 'x-api-key': 'sk-1' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(2));
    expect(nameInputs().map((input) => input.value)).toEqual(['anthropic-beta', 'x-api-key']);
    expect(valueInputs()[1].getAttribute('type')).toBe('password');

    fireEvent.click(screen.getAllByTestId('extra-header-remove')[0]);
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => expect(mocks.onChange).toHaveBeenCalled());
    const updated = mocks.onChange.mock.calls[0][0] as IProvider;
    expect(updated.extra_headers).toEqual({ 'x-api-key': 'sk-1' });
    expect(Array.isArray(updated.extra_headers)).toBe(false);
  });

  it('returns an empty record when all edit rows are cleared', async () => {
    render(
      <EditModeModal
        data={provider({ extra_headers: { 'anthropic-beta': 'x' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(screen.getAllByTestId('extra-header-row')).toHaveLength(1));
    fireEvent.click(screen.getByTestId('extra-header-remove'));
    await waitFor(() => expect(screen.getByTestId('extra-headers-empty')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => expect(mocks.onChange).toHaveBeenCalled());
    const updated = mocks.onChange.mock.calls[0][0] as IProvider;
    expect(updated.extra_headers).toEqual({});
    expect('extra_headers' in updated).toBe(true);
  });

  it('returns an empty record when editing a provider without headers and adding none', async () => {
    render(
      <EditModeModal
        data={provider()}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(screen.getByTestId('provider-extra-headers')).toBeInTheDocument());
    expect(screen.getByTestId('extra-headers-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    await waitFor(() => expect(mocks.onChange).toHaveBeenCalled());
    const updated = mocks.onChange.mock.calls[0][0] as IProvider;
    expect(updated.extra_headers).toEqual({});
  });

  it('forwards filled form rows to fetch-models and detect-protocol hooks and drops them for Bedrock', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );
    await waitFor(() => expect(screen.getByTestId('platform-select')).toBeInTheDocument());
    clickAdd();
    await waitFor(() => expect(nameInputs()).toHaveLength(1));
    fireEvent.change(nameInputs()[0], { target: { value: '  x-tenant  ' } });
    fireEvent.change(valueInputs()[0], { target: { value: ' acme ' } });
    await waitFor(() => expect(mocks.modelListArgs.at(-1)?.[5]).toEqual({ 'x-tenant': 'acme' }));
    expect(mocks.protocolOptions.at(-1)?.extra_headers).toEqual({ 'x-tenant': 'acme' });

    fireEvent.change(screen.getByTestId('platform-select'), { target: { value: 'AWS-Bedrock' } });
    await waitFor(() => expect(mocks.modelListArgs.at(-1)?.[5]).toBeUndefined());
    expect(mocks.protocolOptions.at(-1)?.extra_headers).toBeUndefined();
  });

  it('does not forward an empty record to probe hooks', async () => {
    render(
      <AddPlatformModal
        deepLinkData={{ api_key: 'test-key', base_url: 'https://api.example.com/v1', platform: 'custom' }}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onSubmit={mocks.onSubmit}
      />
    );
    await waitFor(() => expect(screen.getByTestId('platform-select')).toBeInTheDocument());
    clickAdd();
    await waitFor(() => expect(screen.getByTestId('extra-header-row')).toBeInTheDocument());
    expect(mocks.modelListArgs.at(-1)?.[5]).toBeUndefined();
    expect(mocks.protocolOptions.at(-1)?.extra_headers).toBeUndefined();
  });

  it('forwards saved headers from the edit modal and updates when rows change', async () => {
    render(
      <EditModeModal
        data={provider({ extra_headers: { 'anthropic-beta': 'x' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    await waitFor(() => expect(mocks.modelListArgs.at(-1)?.[5]).toEqual({ 'anthropic-beta': 'x' }));
    fireEvent.click(screen.getByTestId('extra-header-remove'));
    await waitFor(() => expect(mocks.modelListArgs.at(-1)?.[5]).toBeUndefined());
  });

  it('forwards edit-modal headers on the base-url blur fetch-models call', async () => {
    render(
      <EditModeModal
        data={provider({ extra_headers: { 'x-tenant': 'acme' } })}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    const baseInput = await screen.findByDisplayValue('https://api.example.com/v1');
    fireEvent.blur(baseInput);
    await waitFor(() =>
      expect(mocks.fetchModelList).toHaveBeenCalledWith(
        expect.objectContaining({ platform: 'custom', extra_headers: { 'x-tenant': 'acme' } })
      )
    );
  });

  it('omits extra_headers on the base-url blur fetch-models call when no rows are filled', async () => {
    render(
      <EditModeModal
        data={provider()}
        modalProps={{ visible: true }}
        modalCtrl={{ close: mocks.close }}
        onChange={mocks.onChange}
      />
    );
    const baseInput = await screen.findByDisplayValue('https://api.example.com/v1');
    fireEvent.blur(baseInput);
    await waitFor(() => expect(mocks.fetchModelList).toHaveBeenCalled());
    const lastCall = mocks.fetchModelList.mock.calls.at(-1);
    if (!lastCall) throw new Error('fetchModelList was not called');
    expect('extra_headers' in (lastCall[0] as Record<string, unknown>)).toBe(false);
  });

  it('hides the section and omits extra_headers on Bedrock edit', async () => {
    render(
      <EditModeModal
        data={provider({
          platform: 'bedrock',
          extra_headers: { 'x-old': 'v' },
          bedrock_config: {
            auth_method: 'accessKey',
            region: 'us-east-1',
            access_key_id: 'ak',
            secret_access_key: 'sk',
          },
        })}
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
});
