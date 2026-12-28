import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import type { Collection } from '@/data/types';
import { Icon } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { Button } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { scrim } from '@/features/settings/tokens';

/** Modal to tick which collections an item belongs to, with inline "new collection". */
export function CollectionPicker({
  visible,
  collections,
  memberIds,
  onToggle,
  onCreate,
  onClose,
}: {
  visible: boolean;
  collections: Collection[];
  memberIds: number[];
  onToggle: (collection: Collection, isMember: boolean) => void;
  /** May throw (ValidationError); the message is shown under the field. */
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? <PickerBody collections={collections} memberIds={memberIds} onToggle={onToggle} onCreate={onCreate} onClose={onClose} /> : null}
    </Modal>
  );
}

function PickerBody({ collections, memberIds, onToggle, onCreate, onClose }: Omit<Parameters<typeof CollectionPicker>[0], 'visible'>) {
  const { colors, space, radius, type, hit } = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  function create() {
    try {
      onCreate(name);
      setName('');
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the collection.');
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={{ backgroundColor: colors.surface, padding: space.xl, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4 }}>
        <T variant="h3" accessibilityRole="header" style={{ marginBottom: space.sm }}>
          Add to collection
        </T>
        <ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">
          {collections.length === 0 ? (
            <T variant="body" color="muted" style={{ marginVertical: space.md }}>
              No collections yet. Create one below.
            </T>
          ) : null}
          {collections.map((c) => {
            const member = memberIds.includes(c.id);
            return (
              <Pressable
                key={c.id}
                testID={`pick-${c.id}`}
                accessibilityRole="checkbox"
                accessibilityLabel={c.name}
                accessibilityState={{ checked: member }}
                onPress={() => onToggle(c, member)}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: hit, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule }}
              >
                <Icon name={member ? 'check-square' : 'square'} size={22} color={member ? 'accent' : 'muted'} />
                <T variant="body" style={{ marginLeft: space.md }}>
                  {c.name}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md }}>
          <TextInput
            testID="new-collection"
            accessibilityLabel="New collection name"
            value={name}
            onChangeText={setName}
            placeholder="New collection"
            placeholderTextColor={colors.muted}
            onSubmitEditing={create}
            style={[type.body, { flex: 1, color: colors.text, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44 }]}
          />
          <Button label="Create" onPress={create} variant="secondary" style={{ marginLeft: space.sm }} testID="create-collection" />
        </View>
        {error ? (
          <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.xs }}>
            {error}
          </T>
        ) : null}
        <Button label="Done" onPress={onClose} style={{ marginTop: space.lg }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: scrim } });
