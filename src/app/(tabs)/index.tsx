import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { FAB, Icon, Menu, Text, TouchableRipple } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DragHandle, EmptyState, RoutineCircle, SectionTitle, Sheet } from '@/components/ui';
import { listRoutines, reorderRoutines } from '@/db/repos/routines';
import { getLastFinishedWorkout } from '@/db/repos/workouts';
import type { RoutineWithLastDone } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { useWorkoutSession } from '@/store/workout';
import { useAppTheme } from '@/theme';
import { daysAgo, relativeDays } from '@/utils/format';

export default function HomeScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { data: routines } = useQuery(listRoutines, []);
  const { data: lastWorkout } = useQuery(getLastFinishedWorkout, []);
  const activeWorkoutId = useWorkoutSession((s) => s.workoutId);
  const activeRoutineName = useWorkoutSession((s) => s.routineName);
  const [items, setItems] = useState<RoutineWithLastDone[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  // Copia local para reordenar con arrastre; se resincroniza cuando cambian los datos.
  const [synced, setSynced] = useState(routines);
  if (routines !== synced) {
    setSynced(routines);
    if (routines) setItems(routines);
  }

  const highlight = (() => {
    if (activeWorkoutId) return { icon: 'play-circle-outline', text: `Continuar: ${activeRoutineName}` };
    if (!lastWorkout) return { icon: 'star-outline', text: 'Aún no hay entrenos' };
    const d = daysAgo(lastWorkout.startedAt);
    const when = d === 0 ? 'hoy' : d === 1 ? 'hace 1 día' : `hace ${d} días`;
    return { icon: 'history', text: `Último entreno: ${when}` };
  })();

  const renderItem = ({ item, drag, isActive }: RenderItemParams<RoutineWithLastDone>) => (
    <ScaleDecorator activeScale={1.02}>
      <TouchableRipple
        onPress={() => router.push({ pathname: '/routine/[id]', params: { id: String(item.id) } })}
        onLongPress={drag}
        delayLongPress={300}
        style={[styles.row, isActive && { backgroundColor: theme.colors.app.circle }]}
        accessibilityLabel={`${item.label} ${item.name}`}
      >
        <>
          <DragHandle onPressIn={drag} />
          <RoutineCircle label={item.label} color={item.color} />
          <Text style={styles.routineName} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={[styles.lastDone, { color: theme.colors.app.muted }]}>{relativeDays(item.lastDoneAt)}</Text>
        </>
      </TouchableRipple>
    </ScaleDecorator>
  );

  return (
    <View style={[styles.flex, { paddingTop: insets.top + 8 }]}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Pressable
          onPress={() => router.push({ pathname: '/exercise-list', params: { mode: 'search' } })}
          style={[styles.search, { backgroundColor: theme.colors.app.sheet }]}
          accessibilityRole="search"
          accessibilityLabel="Buscar en la base de datos de ejercicios"
        >
          <Icon source="magnify" size={28} color={theme.colors.onSurface} />
          <Text style={[styles.searchText, { color: theme.colors.onSurfaceVariant }]} numberOfLines={1}>
            Base de datos de ejercicios
          </Text>
          <Menu
            visible={menuOpen}
            onDismiss={() => setMenuOpen(false)}
            anchor={
              <Pressable hitSlop={12} onPress={() => setMenuOpen(true)} accessibilityLabel="Más opciones">
                <Icon source="dots-vertical" size={26} color={theme.colors.onSurface} />
              </Pressable>
            }
          >
            <Menu.Item
              leadingIcon="plus"
              title="Crear ejercicio personalizado"
              onPress={() => {
                setMenuOpen(false);
                router.push('/custom-exercise');
              }}
            />
            <Menu.Item
              leadingIcon="star-outline"
              title="Favoritos"
              onPress={() => {
                setMenuOpen(false);
                router.push({ pathname: '/exercise-list', params: { mode: 'favorites' } });
              }}
            />
            <Menu.Item
              leadingIcon="cog-outline"
              title="Ajustes"
              onPress={() => {
                setMenuOpen(false);
                router.navigate('/more');
              }}
            />
          </Menu>
        </Pressable>
      </View>

      {/* Tarjeta destacada */}
      <Pressable
        onPress={() => (activeWorkoutId ? router.push('/workout') : router.navigate('/history'))}
        style={({ pressed }) => [
          styles.highlight,
          { backgroundColor: theme.colors.app.highlight, opacity: pressed ? 0.85 : 1 },
        ]}
        accessibilityRole="button"
      >
        <Icon source={highlight.icon} size={30} color={theme.colors.app.onHighlight} />
        <Text style={[styles.highlightText, { color: theme.colors.app.onHighlight }]} numberOfLines={1}>
          {highlight.text}
        </Text>
      </Pressable>

      <SectionTitle>Plan de entrenamiento</SectionTitle>

      <Sheet>
        {routines && items.length === 0 ? (
          <EmptyState
            icon="clipboard-text-outline"
            title="Sin rutinas"
            subtitle="Pulsa el lápiz para crear tu primera rutina de entreno."
          />
        ) : (
          <DraggableFlatList
            data={items}
            keyExtractor={(r) => String(r.id)}
            renderItem={renderItem}
            onDragEnd={({ data }) => {
              setItems(data);
              reorderRoutines(data.map((r) => r.id)).catch(console.warn);
            }}
            activationDistance={8}
            containerStyle={styles.flex}
            contentContainerStyle={{ paddingBottom: 96 }}
          />
        )}
      </Sheet>

      <FAB
        icon="pencil-outline"
        onPress={() => router.push('/routine-editor')}
        style={[styles.fab, { backgroundColor: theme.colors.app.tonal }]}
        color={theme.colors.app.onTonal}
        customSize={64}
        accessibilityLabel="Crear rutina de entreno"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: { paddingHorizontal: 16 },
  search: {
    height: 60,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 12,
  },
  searchText: { flex: 1, fontSize: 19 },
  highlight: {
    marginHorizontal: 16,
    marginTop: 14,
    height: 82,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
  highlightText: { fontSize: 20, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 14,
    height: 82,
  },
  routineName: { flex: 1, fontSize: 22, marginLeft: 12, marginRight: 8 },
  lastDone: { position: 'absolute', right: 14, bottom: 6, fontSize: 15 },
  fab: { position: 'absolute', right: 16, bottom: 16, borderRadius: 18 },
});
