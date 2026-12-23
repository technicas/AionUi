import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setMock, getMock, messageErrorMock } = vi.hoisted(() => ({
  setMock: vi.fn(),
  getMock: vi.fn(),
  messageErrorMock: vi.fn(),
}));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return { ...actual, Message: { ...actual.Message, error: messageErrorMock } };
});
vi.mock('@/common/config/configService', () => ({
  configService: {
    get: (key: string) => getMock(key),
    subscribe: () => () => {},
    set: (...args: unknown[]) => setMock(...args),
  },
}));

import {
  normalizeTeamAutoContinueMaxNoProgress,
  normalizeTeamAutoContinueMaxTurns,
  normalizeTeamAutoContinueMaxWallClockHours,
  useTeamAutoContinueConfig,
} from '@/renderer/pages/team/hooks/useTeamAutoContinueConfig';

beforeEach(() => {
  vi.clearAllMocks();
  getMock.mockReturnValue(undefined);
  setMock.mockResolvedValue(undefined);
  messageErrorMock.mockReset();
});

describe('useTeamAutoContinueConfig', () => {
  it('falls back to the contract defaults when nothing is stored', () => {
    const { result } = renderHook(() => useTeamAutoContinueConfig());
    expect(result.current.config).toEqual({
      enabled: true,
      maxTurns: 50,
      maxWallClockHours: 4,
      maxNoProgress: 3,
    });
  });

  it('normalizes stored values on read', () => {
    getMock.mockImplementation((key: string) => {
      if (key === 'team.autoContinue.enabled') return false;
      if (key === 'team.autoContinue.maxTurns') return 9999;
      if (key === 'team.autoContinue.maxWallClockHours') return 0;
      if (key === 'team.autoContinue.maxNoProgress') return 'not-a-number';
      return undefined;
    });
    const { result } = renderHook(() => useTeamAutoContinueConfig());
    expect(result.current.config).toEqual({
      enabled: false,
      maxTurns: 500,
      maxWallClockHours: 1,
      maxNoProgress: 3,
    });
  });

  it('writes normalized values through configService under the contract keys', async () => {
    const { result } = renderHook(() => useTeamAutoContinueConfig());
    await act(async () => {
      result.current.setEnabled(false);
      await result.current.setMaxTurns(999);
      await result.current.setMaxWallClockHours(4.5);
      await result.current.setMaxNoProgress(25);
    });
    expect(setMock).toHaveBeenCalledWith('team.autoContinue.enabled', false);
    expect(setMock).toHaveBeenCalledWith('team.autoContinue.maxTurns', 500);
    expect(setMock).toHaveBeenCalledWith('team.autoContinue.maxWallClockHours', 5);
    expect(setMock).toHaveBeenCalledWith('team.autoContinue.maxNoProgress', 20);
  });

  it('keeps the cache untouched and toasts when the server rejects a save (400)', async () => {
    setMock.mockRejectedValueOnce(new Error('ConfigService PUT failed (400)'));
    const { result } = renderHook(() => useTeamAutoContinueConfig());
    await act(async () => {
      await result.current.setMaxTurns(999);
    });
    expect(messageErrorMock).toHaveBeenCalledWith('settings.teamAutoContinueSaveFailed');
    // getMock still returns the original value: no local setLocal/rollback write happened.
    expect(getMock('team.autoContinue.maxTurns')).toBeUndefined();
    expect(result.current.config.maxTurns).toBe(50);
  });

  it('pure normalizers match the contract ranges', () => {
    expect(normalizeTeamAutoContinueMaxTurns(0)).toBe(1);
    expect(normalizeTeamAutoContinueMaxWallClockHours(73)).toBe(72);
    expect(normalizeTeamAutoContinueMaxNoProgress(0)).toBe(1);
  });
});
