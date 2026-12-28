import { useState } from 'react';
import { Pressable } from 'react-native';

import type { TargetType } from '@/data/libraryTypes';
import { Icon } from '@/features/common/Icon';
import { useTheme } from '@/features/settings/theme';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { useToast } from '@/store/toast';

/** Saves or unsaves a note, book, quote or command. */
export function BookmarkButton({ type, id, initial }: { type: TargetType; id: number; initial?: boolean }) {
  const { hit, colors } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const [on, setOn] = useState(() => initial ?? getRepos().saved.isBookmarked(type, id));
  return (
    <Pressable
      testID="bookmark"
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from saved' : 'Save for later'}
      accessibilityState={{ selected: on }}
      hitSlop={8}
      onPress={() => {
        const now = getRepos().saved.toggleBookmark(type, id);
        setOn(now);
        bump();
        useToast.getState().show(now ? 'Saved' : 'Removed from saved');
      }}
      style={{ minWidth: hit, minHeight: hit, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name="bookmark" size={22} color={on ? colors.accent : colors.muted} />
    </Pressable>
  );
}
