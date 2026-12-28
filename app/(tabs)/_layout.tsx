import { Tabs, useRouter } from 'expo-router';
import { View } from 'react-native';

import { Icon, type IconName } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Feed', icon: 'home' },
  { name: 'library', title: 'Library', icon: 'book-open' },
  { name: 'saved', title: 'Saved', icon: 'bookmark' },
  { name: 'settings', title: 'Settings', icon: 'sliders' },
];

export default function TabsLayout() {
  const { colors, space, type, radius } = useTheme();
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.rule, height: 64, paddingTop: space.xs },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { ...type.caption, fontSize: 10.5, marginBottom: space.xs },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.slice(0, 2).map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={22} color={String(color)} />, tabBarButtonTestID: `tab-${t.name}` }}
        />
      ))}
      {/* Quotes is its own full-screen page: this tab is a button that opens it. */}
      <Tabs.Screen
        name="quotes-tab"
        options={{
          title: 'Quotes',
          tabBarButtonTestID: 'tab-quotes',
          tabBarAccessibilityLabel: 'Quotes',
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.accent,
          tabBarIcon: () => (
            <View style={{ width: 44, height: 26, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <T variant="h3" color="accent" style={{ lineHeight: 30, marginTop: 4 }}>
                {'\u201C'}
              </T>
            </View>
          ),
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/quotes');
          },
        }}
      />
      {TABS.slice(2).map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={22} color={String(color)} />, tabBarButtonTestID: `tab-${t.name}` }}
        />
      ))}
    </Tabs>
  );
}
