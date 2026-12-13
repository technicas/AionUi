import { describe, expect, it } from 'vitest';
import {
  scanToolOutputPaths,
  TOOL_OUTPUT_MAX_PATHS,
  TOOL_OUTPUT_SCAN_MAX_CHARS,
} from '@/renderer/utils/chat/toolOutputPaths';

const pathSegments = (text: string) => scanToolOutputPaths(text).segments.filter((segment) => segment.kind === 'path');

const roundTrip = (text: string) =>
  scanToolOutputPaths(text)
    .segments.map((segment) => segment.text)
    .join('');

describe('scanToolOutputPaths', () => {
  it('recognizes Windows and POSIX absolute paths', () => {
    const text = 'see D:/AionUi/docs/ISSUES.md and /opt/aionui/outputs/report.xlsx.';
    const paths = pathSegments(text);

    expect(paths).toHaveLength(2);
    expect(paths[0]).toMatchObject({
      kind: 'path',
      path: 'D:/AionUi/docs/ISSUES.md',
      text: 'D:/AionUi/docs/ISSUES.md',
    });
    expect(paths[1]).toMatchObject({
      kind: 'path',
      path: '/opt/aionui/outputs/report.xlsx',
      text: '/opt/aionui/outputs/report.xlsx',
    });
    expect(roundTrip(text)).toBe(text);
  });

  it('keeps the chip text free of quotes and brackets', () => {
    const text = 'files "C:\\repo\\a.md" and (<D:\\repo\\b.md>) plus (C:\\repo\\c.md)';
    const paths = pathSegments(text);

    expect(paths.map((segment) => segment.text)).toEqual(['C:\\repo\\a.md', 'D:\\repo\\b.md', 'C:\\repo\\c.md']);
    expect(roundTrip(text)).toBe(text);
  });

  it('strips trailing sentence punctuation from the path but keeps it in the text', () => {
    const text = 'open /var/log/app.log. then /var/log/other.log), and /var/log/third.log;';
    const paths = pathSegments(text);

    expect(paths.map((segment) => segment.path)).toEqual([
      '/var/log/app.log',
      '/var/log/other.log',
      '/var/log/third.log',
    ]);
    expect(roundTrip(text)).toBe(text);
  });

  it('splits a trailing line/column suffix out of the path', () => {
    const text = 'at /var/log/app.log:145 and /var/log/app.log:145:7';
    const paths = pathSegments(text);

    expect(paths).toHaveLength(2);
    expect(paths[0]).toMatchObject({ path: '/var/log/app.log', text: '/var/log/app.log:145', line: 145 });
    expect(paths[1]).toMatchObject({
      path: '/var/log/app.log',
      text: '/var/log/app.log:145:7',
      line: 145,
      column: 7,
    });
    expect(roundTrip(text)).toBe(text);
  });

  it('recognizes Windows paths that contain spaces', () => {
    const text = 'see C:\\Program Files\\Git\\bin\\git.exe and more';
    const paths = pathSegments(text);

    expect(paths).toHaveLength(1);
    expect(paths[0]).toMatchObject({
      path: 'C:\\Program Files\\Git\\bin\\git.exe',
      text: 'C:\\Program Files\\Git\\bin\\git.exe',
    });
    expect(roundTrip(text)).toBe(text);
  });

  it('recognizes spaced paths with a trailing line suffix', () => {
    const text = 'at C:\\Users\\me\\My Docs\\a.md:12 now';
    const paths = pathSegments(text);

    expect(paths).toHaveLength(1);
    expect(paths[0]).toMatchObject({
      path: 'C:\\Users\\me\\My Docs\\a.md',
      text: 'C:\\Users\\me\\My Docs\\a.md:12',
      line: 12,
    });
    expect(roundTrip(text)).toBe(text);
  });

  it('does not swallow following prose into a spaced candidate', () => {
    const text = 'see C:\\Program Files\\Git\\bin\\git.exe and more';
    expect(pathSegments(text)[0]?.text).toBe('C:\\Program Files\\Git\\bin\\git.exe');
    expect(roundTrip(text)).toBe(text);
  });

  it('keeps spaced runs without an extension or trailing separator as text', () => {
    expect(pathSegments('C:\\Program Files\\not a path')).toHaveLength(0);

    const text = 'C:\\Program Files\\not a path and C:\\temp and config.json';
    expect(pathSegments(text)).toHaveLength(0);
    expect(roundTrip(text)).toBe(text);
  });

  it('does not turn URLs into paths', () => {
    const text = 'https://example.com/docs/foo.md and file:///D:/x/y.md and //cdn.example.com/a.png';
    expect(pathSegments(text)).toHaveLength(0);
    expect(roundTrip(text)).toBe(text);
  });

  it('rejects traversal segments and bare relative paths', () => {
    const text = '/repo/../secret.md docs/fork/FEATURES.md ./ISSUES.md';
    expect(pathSegments(text)).toHaveLength(0);
    expect(roundTrip(text)).toBe(text);
  });

  it('leaves text over the scan cap unsegmented', () => {
    const text = `/tmp/a.txt ${'x'.repeat(TOOL_OUTPUT_SCAN_MAX_CHARS)}`;
    const result = scanToolOutputPaths(text);

    expect(result.skipped).toBe(true);
    expect(result.segments).toEqual([{ kind: 'text', text }]);
  });

  it('caps the number of chips per output', () => {
    const lines = Array.from({ length: TOOL_OUTPUT_MAX_PATHS + 1 }, (_, index) => `/tmp/file-${index}.txt`);
    const text = lines.join('\n');
    const result = scanToolOutputPaths(text);
    const paths = result.segments.filter((segment) => segment.kind === 'path');

    expect(paths).toHaveLength(TOOL_OUTPUT_MAX_PATHS);
    expect(result.skipped).toBe(true);
    expect(roundTrip(text)).toBe(text);
  });

  it('returns one text segment when nothing matches', () => {
    const text = 'plain log line without paths';
    expect(scanToolOutputPaths(text).segments).toEqual([{ kind: 'text', text }]);
    expect(scanToolOutputPaths('').segments).toEqual([]);
  });
});
