import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Appbar, Menu } from 'react-native-paper';

import { useAppTheme } from '@/theme';

export type HeaderAction = { icon: string; onPress: () => void; label: string; disabled?: boolean };
export type MenuItem = { title: string; onPress: () => void; leadingIcon?: string; disabled?: boolean };

type Props = {
  title?: string;
  /** Icono a la izquierda; por defecto, flecha atrás. `null` lo oculta. */
  leftIcon?: string | null;
  onLeftPress?: () => void;
  leftLabel?: string;
  actions?: HeaderAction[];
  menu?: MenuItem[];
  children?: ReactNode;
};

/** AppBar "small" de M3 sobre el fondo gris (3-rutina.jpeg, 4-anadir-ejercicio.jpeg). */
export function Header({
  title,
  leftIcon = 'arrow-left',
  onLeftPress,
  leftLabel,
  actions = [],
  menu,
  children,
}: Props) {
  const theme = useAppTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <Appbar.Header style={{ backgroundColor: theme.colors.app.background, height: 72 }} mode="small">
      {leftIcon !== null && (
        <Appbar.Action
          icon={leftIcon}
          size={28}
          onPress={onLeftPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
          accessibilityLabel={leftLabel ?? 'Atrás'}
        />
      )}
      {children ?? (
        <Appbar.Content
          title={title ?? ''}
          titleStyle={{ fontSize: 24, fontWeight: '400' }}
          style={{ marginLeft: leftIcon === null ? 8 : 4 }}
        />
      )}
      {actions.map((a) => (
        <Appbar.Action
          key={a.label}
          icon={a.icon}
          size={28}
          onPress={a.onPress}
          disabled={a.disabled}
          accessibilityLabel={a.label}
        />
      ))}
      {menu && menu.length > 0 && (
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <Appbar.Action
              icon="dots-vertical"
              size={28}
              onPress={() => setMenuOpen(true)}
              accessibilityLabel="Más opciones"
            />
          }
          anchorPosition="bottom"
        >
          {menu.map((m) => (
            <Menu.Item
              key={m.title}
              title={m.title}
              leadingIcon={m.leadingIcon}
              disabled={m.disabled}
              onPress={() => {
                setMenuOpen(false);
                m.onPress();
              }}
            />
          ))}
        </Menu>
      )}
    </Appbar.Header>
  );
}
