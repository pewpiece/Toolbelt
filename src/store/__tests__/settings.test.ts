import { createRepos } from '@/data';
import { createTestDb } from '@/db/testing';

import { setReposForTesting } from '../repos';
import { DEFAULT_FONT_SIZE, parseFontSize, parseShortcutOs, parseThemeMode, useSettings } from '../settings';

afterAll(() => setReposForTesting(null));

describe('settings store', () => {
  it('parses stored values defensively', () => {
    expect(parseThemeMode('ink')).toBe('ink');
    expect(parseThemeMode('sepia')).toBe('sepia');
    expect(parseThemeMode('light')).toBe('paper'); // v1.0 stored value
    expect(parseThemeMode('dark')).toBe('ink'); // v1.0 stored value
    expect(parseThemeMode('purple')).toBe('system');
    expect(parseThemeMode(null)).toBe('system');
    expect(parseShortcutOs('mac')).toBe('mac');
    expect(parseShortcutOs('amiga')).toBe('windows');
    expect(parseShortcutOs(null)).toBe('windows');
    expect(parseFontSize('18')).toBe(18);
    expect(parseFontSize('abc')).toBe(DEFAULT_FONT_SIZE);
    expect(parseFontSize('999')).toBe(DEFAULT_FONT_SIZE);
    expect(parseFontSize(null)).toBe(DEFAULT_FONT_SIZE);
  });

  it('persists changes and restores them on hydrate', () => {
    const repos = createRepos(createTestDb());
    setReposForTesting(repos);
    useSettings.getState().setThemeMode('ink');
    useSettings.getState().setFontSize(18);
    useSettings.getState().setShortcutOs('mac');
    expect(repos.settings.get('themeMode')).toBe('ink');
    expect(repos.settings.get('fontSize')).toBe('18');
    expect(repos.settings.get('shortcutOs')).toBe('mac');

    useSettings.setState({ themeMode: 'system', fontSize: DEFAULT_FONT_SIZE, shortcutOs: 'windows' });
    useSettings.getState().hydrate();
    expect(useSettings.getState()).toMatchObject({ themeMode: 'ink', fontSize: 18, shortcutOs: 'mac' });
  });

  it('keeps working in memory if saving fails', () => {
    setReposForTesting({
      settings: {
        set: () => {
          throw new Error('disk full');
        },
      },
    } as never);
    expect(() => useSettings.getState().setThemeMode('paper')).not.toThrow();
    expect(useSettings.getState().themeMode).toBe('paper');
  });
});
