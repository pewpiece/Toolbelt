import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';

import { ValidationError } from '@/data/validation';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Button, EmptyState, Screen } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { useToast } from '@/store/toast';

/** Write or edit one of your own notes. */
export default function MyNoteEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { colors, space, radius, type } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const existing = id ? getRepos().library.noteById(Number(id)) : null;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const saving = useRef(false);

  if (id && (!existing || existing.source !== 'user')) {
    return (
      <Screen>
        <ScreenHeader />
        <EmptyState title="Note not found" hint="Only your own notes can be edited." />
      </Screen>
    );
  }

  function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      const lib = getRepos().library;
      const saved = existing ? lib.updateUserNote(existing.id, { title, body }) : lib.createUserNote({ title, body });
      bump();
      useToast.getState().show('Saved');
      if (existing) router.back();
      else router.replace({ pathname: '/note/[slug]', params: { slug: saved.slug } });
    } catch (e) {
      saving.current = false;
      setError(e instanceof ValidationError ? { field: e.field, message: e.message } : { field: 'form', message: 'Could not save the note.' });
    }
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Delete this note?', 'It will be removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          getRepos().library.deleteUserNote(existing.id);
          bump();
          useToast.getState().show('Deleted');
          router.replace('/saved');
        },
      },
    ]);
  }

  const input = [type.body, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, padding: space.md }];
  const err = (field: string) =>
    error?.field === field ? (
      <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.xs }}>
        {error.message}
      </T>
    ) : null;

  return (
    <Screen>
      <ScreenHeader eyebrow="My notes" title={existing ? 'Edit note' : 'New note'} backLabel="Saved" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="eyebrow" color="muted" style={{ marginBottom: space.xs }}>
          Title
        </T>
        <TextInput testID="mynote-title" accessibilityLabel="Title" value={title} onChangeText={setTitle} placeholder="What is this note about?" placeholderTextColor={colors.muted} style={input} maxLength={220} />
        {err('title')}
        <T variant="eyebrow" color="muted" style={{ marginTop: space.lg, marginBottom: space.xs }}>
          Note
        </T>
        <TextInput
          testID="mynote-body"
          accessibilityLabel="Note"
          value={body}
          onChangeText={setBody}
          multiline
          textAlignVertical="top"
          placeholder={'Write freely. You can use ## headings, - lists, **bold** and `code`.'}
          placeholderTextColor={colors.muted}
          style={[...input, { minHeight: 240 }]}
        />
        {err('body')}
        {error?.field === 'form' ? (
          <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.sm }}>
            {error.message}
          </T>
        ) : null}
        <View style={{ marginTop: space.xl }}>
          <Button label={existing ? 'Save changes' : 'Save note'} onPress={save} testID="mynote-save" />
          {existing ? <Button label="Delete note" variant="ghost" onPress={confirmDelete} style={{ marginTop: space.sm }} testID="mynote-delete" /> : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
