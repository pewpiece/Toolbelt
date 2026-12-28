import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { ToastHost } from '@/features/common/Toast';
import { ErrorState } from '@/features/common/ui';
import { VariableFormHost } from '@/features/items/VariableForm';
import { useAppFonts } from '@/features/settings/fonts';
import { useTheme } from '@/features/settings/theme';
import { bootstrapDatabase, seedStarterContent } from '@/services/bootstrap';
import { useLibrary } from '@/store/library';

/** Replaces the default red error screen for crashes inside any route. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <ErrorState message={`Something went wrong: ${error.message}`} onRetry={retry} />
    </View>
  );
}

export default function RootLayout() {
  const { colors, dark } = useTheme();
  // Step 1 runs once (idempotent, so a dev-mode double invoke is harmless).
  const [dbError] = useState<string | null>(() => {
    try {
      bootstrapDatabase();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'The database could not be opened.';
    }
  });
  const [seedError, setSeedError] = useState<string | null>(null);
  const fontsReady = useAppFonts();
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const bump = useLibrary((s) => s.bump);

  // Step 2: install or upgrade the starter packs without freezing the first frame.
  useEffect(() => {
    if (dbError) return;
    let cancelled = false;
    seedStarterContent((p) => !cancelled && setProgress(p))
      .then((result) => {
        if (cancelled) return;
        if (result.invalid.length) setSeedError(`Some built-in content could not be loaded: ${result.invalid.join(', ')}`);
        bump();
        setReady(true);
      })
      .catch((e: unknown) => {
        if (!cancelled) setSeedError(e instanceof Error ? e.message : 'Installing the built-in content failed.');
        if (!cancelled) setReady(true); // the app is still usable without them
      });
    return () => {
      cancelled = true;
    };
  }, [dbError, bump]);

  const error = dbError;
  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}>
        <ErrorState message={`DevCheat could not start: ${error}`} />
      </View>
    );
  }
  if (!ready || !fontsReady) {
    return <SetupScreen progress={progress} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom', animationDuration: 220 }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="quotes" options={{ animation: 'fade', animationDuration: 240 }} />
      </Stack>
      <VariableFormHost />
      <ToastHost />
      {seedError ? <SeedWarning message={seedError} /> : null}
    </View>
  );
}

/** Shown while the built-in library installs on first launch (and while fonts load). */
function SetupScreen({ progress }: { progress: { done: number; total: number } | null }) {
  const { colors, space, type } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg, padding: space.xxl }}>
      <Text style={[type.display, { color: colors.text }]}>DevCheat</Text>
      {progress ? (
        <Text style={[type.body, { color: colors.muted, marginTop: space.sm }]} accessibilityLiveRegion="polite">
          Setting up your library... {progress.done} / {progress.total}
        </Text>
      ) : null}
    </View>
  );
}

function SeedWarning({ message }: { message: string }) {
  const { colors, space, radius, type } = useTheme();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: space.huge, left: space.md, right: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.danger }}>
      <Text style={[type.small, { color: colors.bg }]}>{message}</Text>
    </View>
  );
}
