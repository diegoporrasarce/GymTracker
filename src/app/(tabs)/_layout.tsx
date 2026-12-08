import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { BottomNavigation, Icon } from 'react-native-paper';

import { useAppTheme } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_ICONS: Record<string, string> = {
  index: 'play-circle-outline',
  stats: 'chart-line-variant',
  history: 'history',
  body: 'account-outline',
  more: 'menu',
};

function MaterialTabBar({ state, descriptors, emitter, navigateToTab, insets }: TabBarProps) {
  const theme = useAppTheme();
  const routeName = (key: string) => state.routes.find((r) => r.key === key)?.name ?? key;
  return (
    <BottomNavigation.Bar
      // El estado de React Navigation es compatible con el de Paper (index + routes con key).
      navigationState={state as unknown as ComponentProps<typeof BottomNavigation.Bar>['navigationState']}
      safeAreaInsets={insets}
      style={{ backgroundColor: theme.colors.app.background }}
      activeColor={theme.colors.onSurface}
      inactiveColor={theme.colors.onSurfaceVariant}
      activeIndicatorStyle={{ backgroundColor: theme.colors.app.tonal }}
      onTabPress={({ route, preventDefault }) => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (event.defaultPrevented) {
          preventDefault();
        } else {
          navigateToTab(route.key);
        }
      }}
      renderIcon={({ route, color }) => (
        <Icon source={TAB_ICONS[routeName(route.key)] ?? 'circle'} size={26} color={color} />
      )}
      getLabelText={({ route }) => descriptors[route.key]?.options.title ?? route.key}
      labelMaxFontSizeMultiplier={1.2}
    />
  );
}

export default function TabsLayout() {
  const theme = useAppTheme();
  return (
    <Tabs
      tabBar={(props) => <MaterialTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.colors.app.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Entreno' }} />
      <Tabs.Screen name="stats" options={{ title: 'Estadísticas' }} />
      <Tabs.Screen name="history" options={{ title: 'Historial' }} />
      <Tabs.Screen name="body" options={{ title: 'Cuerpo' }} />
      <Tabs.Screen name="more" options={{ title: 'Más' }} />
    </Tabs>
  );
}
