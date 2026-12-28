import { View } from 'react-native';

import { keysFor } from '@/data/referenceRepo';
import type { OsName, Shortcut } from '@/data/libraryTypes';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';

import { Keys } from './Keys';

/** One shortcut: what it does on the left, the keys for the chosen OS on the right. */
export function ShortcutRow({ shortcut, os, showApp }: { shortcut: Shortcut; os: OsName; showApp?: boolean }) {
  const { colors, space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule, minHeight: 52 }}>
      <View style={{ flex: 1, paddingRight: space.md }}>
        <T variant="body">{shortcut.action}</T>
        {showApp ? (
          <T variant="caption" color="muted">
            {shortcut.app}
          </T>
        ) : null}
      </View>
      <Keys keys={keysFor(shortcut, os)} />
    </View>
  );
}
