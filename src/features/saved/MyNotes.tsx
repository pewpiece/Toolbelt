import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { TargetType } from '@/data/libraryTypes';
import { ValidationError } from '@/data/validation';
import { useQuery } from '@/features/common/useQuery';
import { T } from '@/features/common/Typography';
import { Button, Card } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';

/** The reader's own notes on one thing: list, add, edit, delete. */
export function MyNotes({ type, id }: { type: TargetType; id: number }) {
  const { colors, space, radius, type: ty } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const { data: notes = [] } = useQuery(() => getRepos().saved.notesFor(type, id), `${type}:${id}`);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  function save() {
    try {
      const repo = getRepos().saved;
      if (editing === null) repo.addNote(type, id, draft);
      else repo.updateNote(editing, draft);
      setDraft('');
      setEditing(null);
      setError(null);
      bump();
    } catch (e) {
      setError(e instanceof ValidationError ? e.message : 'Could not save the note.');
    }
  }

  return (
    <View style={{ marginTop: space.xxl }}>
      <T variant="h3" accessibilityRole="header">
        My notes
      </T>
      {notes.map((n) => (
        <Card key={n.id} style={{ marginTop: space.md }}>
          <T variant="body">{n.body}</T>
          <View style={[styles.row, { marginTop: space.sm }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit this note"
              hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }}
              onPress={() => {
                setEditing(n.id);
                setDraft(n.body);
              }}
            >
              <T variant="small" color="accent">
                Edit
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete this note"
              hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }}
              style={{ marginLeft: space.xl }}
              onPress={() => {
                getRepos().saved.removeNote(n.id);
                if (editing === n.id) {
                  setEditing(null);
                  setDraft('');
                }
                bump();
              }}
            >
              <T variant="small" color="danger">
                Delete
              </T>
            </Pressable>
          </View>
        </Card>
      ))}
      <TextInput
        testID="my-note-input"
        accessibilityLabel="Write a note"
        multiline
        value={draft}
        onChangeText={setDraft}
        placeholder="Write a note for yourself"
        placeholderTextColor={colors.muted}
        textAlignVertical="top"
        style={[
          ty.body,
          { color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, padding: space.md, minHeight: 88, marginTop: space.md },
        ]}
      />
      {error ? (
        <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.xs }}>
          {error}
        </T>
      ) : null}
      <Button label={editing === null ? 'Add note' : 'Save changes'} variant="secondary" onPress={save} style={{ marginTop: space.sm, alignSelf: 'flex-start' }} testID="my-note-save" />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
