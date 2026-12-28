import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { ITEM_TYPES, type Item, type ItemInput, type ItemType } from '@/data/types';
import { LIMITS, ValidationError } from '@/data/validation';
import { T } from '@/features/common/Typography';
import { Button, Chip } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';

export function ItemForm({
  initial,
  onSubmit,
  submitLabel = 'Save',
}: {
  initial?: Item | null;
  /** May throw; a ValidationError is shown next to its field, anything else at the bottom. */
  onSubmit: (input: ItemInput) => void;
  submitLabel?: string;
}) {
  const { colors, space, radius, type: ty } = useTheme();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [type, setType] = useState<ItemType>(initial?.type ?? 'snippet');
  const [language, setLanguage] = useState(initial?.language ?? '');
  const [tagText, setTagText] = useState((initial?.tags ?? []).join(', '));
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function submit() {
    setFieldError(null);
    setFormError(null);
    try {
      onSubmit({ title, body, description, type, language: language || null, tags: tagText.split(',') });
    } catch (e) {
      if (e instanceof ValidationError) setFieldError({ field: e.field, message: e.message });
      else setFormError(e instanceof Error ? e.message : 'Could not save.');
    }
  }

  const input = [ty.body, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm + 2 }];
  const err = (field: string) =>
    fieldError?.field === field ? (
      <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.xs }}>
        {fieldError.message}
      </T>
    ) : null;
  const label = (t: string) => (
    <T variant="eyebrow" color="muted" style={{ marginBottom: space.xs, marginTop: space.lg }}>
      {t}
    </T>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: space.huge * 2 }} keyboardShouldPersistTaps="handled">
      {initial && initial.source !== 'user' ? (
        <T variant="small" color="muted">
          This item comes from a pack. Saving changes makes it yours, and pack updates will no longer overwrite it.
        </T>
      ) : null}

      {label('Title')}
      <TextInput testID="field-title" accessibilityLabel="Title" value={title} onChangeText={setTitle} maxLength={LIMITS.title + 50} style={input} placeholder="Undo last commit" placeholderTextColor={colors.muted} />
      {err('title')}

      {label('Body (use {{name}} for fill-in values)')}
      <TextInput
        testID="field-body"
        accessibilityLabel="Body"
        value={body}
        onChangeText={setBody}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        textAlignVertical="top"
        style={[...input, ty.code, { minHeight: 140 }]}
        placeholder="git reset --soft HEAD~1"
        placeholderTextColor={colors.muted}
      />
      {err('body')}

      {label('Description (optional)')}
      <TextInput testID="field-description" accessibilityLabel="Description" value={description} onChangeText={setDescription} style={input} placeholder="One line on what it does" placeholderTextColor={colors.muted} />
      {err('description')}

      {label('Type')}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {ITEM_TYPES.map((t) => (
          <Chip key={t} label={t} selected={type === t} onPress={() => setType(t)} testID={`type-${t}`} />
        ))}
      </View>
      {err('type')}

      {label('Language (optional, for colouring)')}
      <TextInput testID="field-language" accessibilityLabel="Language" value={language} onChangeText={setLanguage} autoCapitalize="none" style={input} placeholder="bash, python, sql..." placeholderTextColor={colors.muted} />
      {err('language')}

      {label('Tags (comma separated)')}
      <TextInput testID="field-tags" accessibilityLabel="Tags" value={tagText} onChangeText={setTagText} autoCapitalize="none" style={input} placeholder="git, undo" placeholderTextColor={colors.muted} />
      {err('tags')}

      {formError ? (
        <T variant="body" color="danger" accessibilityRole="alert" style={{ marginTop: space.md }}>
          {formError}
        </T>
      ) : null}
      <Button label={submitLabel} onPress={submit} style={{ marginTop: space.xxl }} testID="submit-item" />
    </ScrollView>
  );
}
