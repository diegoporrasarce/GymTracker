import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { ActivityIndicator, LogBox, StyleSheet, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider, Text } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initDatabase } from '@/db/client';
import { useSettings } from '@/store/settings';
import { useWorkoutSession } from '@/store/workout';
import { darkTheme, lightTheme } from '@/theme';

// Aviso interno de react-native-draggable-flatlist con Reanimated 4 (inofensivo).
// react-native-draggable-flatlist pasa dependencias a useAnimatedStyle; Reanimated 4 avisa en cada render.
// Es inocuo, pero enviar el aviso a Metro en cada render ralentiza el modo desarrollo: se filtra en origen.
const REANIMATED_DEPS_WARNING = '[Reanimated] Dependencies should only be used on the web';
LogBox.ignoreLogs([REANIMATED_DEPS_WARNING]);
if (__DEV__) {
  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith(REANIMATED_DEPS_WARNING)) return;
    warn(...args);
  };
}

export default function RootLayout() {
  const systemScheme = useColorScheme();
  const themePref = useSettings((s) => s.theme);
  const loadSettings = useSettings((s) => s.load);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dark = themePref === 'system' ? systemScheme === 'dark' : themePref === 'dark';
  const theme = dark ? darkTheme : lightTheme;

  useEffect(() => {
    initDatabase()
      .then(loadSettings)
      .then(() => useWorkoutSession.getState().restore())
      .then(() => setReady(true))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [loadSettings]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => {});
  }, [theme]);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          {ready ? (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
                animation: 'slide_from_right',
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="routine-editor"
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen
                name="workout/index"
                options={{ gestureEnabled: false, animation: 'slide_from_bottom' }}
              />
              <Stack.Screen name="workout/summary" options={{ gestureEnabled: false, animation: 'fade' }} />
            </Stack>
          ) : (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
              {error ? (
                <Text variant="bodyLarge" style={{ color: theme.colors.error, padding: 24 }}>
                  No se pudo abrir la base de datos: {error}
                </Text>
              ) : (
                <ActivityIndicator color={theme.colors.primary} />
              )}
            </View>
          )}
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
