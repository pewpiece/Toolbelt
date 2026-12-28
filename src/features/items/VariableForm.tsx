import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { T } from '@/features/common/Typography';
import { Button } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { scrim } from '@/features/settings/tokens';
import { useCopy } from '@/store/copy';

/** Bottom sheet shown on Copy when the item has {{variables}}. Mounted once at the app root. */
export function VariableFormHost() {
  const { pending, variables, confirm, cancel } = useCopy();
  return <VariableForm visible={!!pending} title={pending?.title ?? ''} variables={variables} onSubmit={confirm} onCancel={cancel} />;
}

interface VariableFormProps {
  visible: boolean;
  title: string;
  variables: string[];
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}

export function VariableForm(props: VariableFormProps) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onCancel}>
      {/* Content only mounts while visible, so field values start empty on every open. */}
      {props.visible ? <VariableFormBody {...props} /> : null}
    </Modal>
  );
}

function VariableFormBody({ title, variables, onSubmit, onCancel }: VariableFormProps) {
  const { colors, space, radius, type } = useTheme();
  const [values, setValues] = useState<Record<string, string>>({});

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
      <View style={{ backgroundColor: colors.surface, padding: space.xl, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4 }}>
        <T variant="h3" accessibilityRole="header">
          Fill in values
        </T>
        <T variant="small" color="muted" numberOfLines={1} style={{ marginBottom: space.md }}>
          {title}
        </T>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 320 }}>
          {variables.map((name, i) => (
            <View key={name} style={{ marginBottom: space.md }}>
              <T variant="caption" color="muted" style={{ marginBottom: space.xs }}>
                {name}
              </T>
              <TextInput
                testID={`var-${name}`}
                accessibilityLabel={name}
                autoFocus={i === 0}
                autoCapitalize="none"
                autoCorrect={false}
                value={values[name] ?? ''}
                onChangeText={(v) => setValues((s) => ({ ...s, [name]: v }))}
                placeholder={`{{${name}}}`}
                placeholderTextColor={colors.muted}
                style={[type.body, { color: colors.text, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44 }]}
              />
            </View>
          ))}
        </ScrollView>
        <T variant="caption" color="muted" style={{ marginBottom: space.md }}>
          Empty fields stay as {'{{name}}'} in the copied text.
        </T>
        <View style={styles.row}>
          <Button label="Cancel" variant="secondary" onPress={onCancel} style={{ flex: 1, marginRight: space.sm }} />
          <Button label="Copy" onPress={() => onSubmit(values)} style={{ flex: 1 }} testID="var-submit" />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: scrim },
  row: { flexDirection: 'row' },
});
