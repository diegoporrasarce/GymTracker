import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  Chip,
  Dialog,
  FAB,
  Icon,
  Menu,
  Portal,
  Searchbar,
  Snackbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EquipmentIcon } from '@/components/EquipmentIcon';
import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { EmptyState, RoundButton, Sheet } from '@/components/ui';
import {
  EQUIPMENT_FILTERS,
  EQUIPMENT_LABEL,
  MUSCLE_GROUP_LABEL,
  type Equipment,
  type MuscleGroup,
} from '@/data/domain';
import { listExercises, setFavorite } from '@/db/repos/exercises';
import { addExercisesToRoutine, updateRoutineExercise } from '@/db/repos/routines';
import type { ExerciseWithUsage } from '@/db/types';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';
import { normalize, relativeDays } from '@/utils/format';

type Mode = 'group' | 'favorites' | 'custom' | 'search';
type Sort = 'name' | 'mostUsed' | 'lastUsed';

const SORT_LABEL: Record<Sort, string> = { name: 'Nombre', mostUsed: 'Más usados', lastUsed: 'Último uso' };

/** 5-grupo-muscular.jpeg (y buscador global / favoritos / personalizados). */
export default function ExerciseListScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: Mode; group?: MuscleGroup; routineId?: string; replace?: string }>();
  const mode: Mode = params.mode ?? 'group';
  const routineId = params.routineId ? Number(params.routineId) : null;
  const replaceId = params.replace ? Number(params.replace) : null;
  const selecting = routineId != null && replaceId == null;

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(mode === 'search');
  const [sort, setSort] = useState<Sort>('name');
  const [sortMenu, setSortMenu] = useState(false);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [info, setInfo] = useState<ExerciseWithUsage | null>(null);
  const [snack, setSnack] = useState('');
  const defaultRest = useSettings((s) => s.defaultRest);

  const { data } = useQuery(
    () =>
      listExercises({
        group: mode === 'group' ? params.group : undefined,
        favorites: mode === 'favorites',
        custom: mode === 'custom',
      }),
    [mode, params.group],
  );

  const title =
    mode === 'favorites'
      ? 'Favoritos'
      : mode === 'custom'
        ? 'Ejercicios personalizados'
        : mode === 'search'
          ? 'Buscar ejercicios'
          : MUSCLE_GROUP_LABEL[params.group ?? 'chest'];

  const items = useMemo(() => {
    let list = data ?? [];
    if (equipment) list = list.filter((e) => e.equipment.includes(equipment));
    const q = normalize(query.trim());
    if (q) {
      const words = q.split(/\s+/);
      list = list.filter((e) => {
        const hay = normalize(`${e.name} ${MUSCLE_GROUP_LABEL[e.muscleGroup]}`);
        return words.every((w) => hay.includes(w));
      });
    }
    const sorted = [...list];
    if (sort === 'mostUsed') sorted.sort((a, b) => b.timesDone - a.timesDone || a.name.localeCompare(b.name, 'es'));
    else if (sort === 'lastUsed') sorted.sort((a, b) => (b.lastDoneAt ?? 0) - (a.lastDoneAt ?? 0));
    else sorted.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return sorted;
  }, [data, equipment, query, sort]);

  const toggleFavorite = async (e: ExerciseWithUsage) => {
    await setFavorite(e.id, !e.isFavorite);
    setSnack(e.isFavorite ? 'Quitado de favoritos' : 'Añadido a favoritos');
  };

  const onPress = async (e: ExerciseWithUsage) => {
    if (replaceId != null) {
      await updateRoutineExercise(replaceId, { exerciseId: e.id });
      router.back();
      return;
    }
    if (selecting) {
      setSelected((prev) => (prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id]));
      return;
    }
    setInfo(e);
  };

  const confirm = async () => {
    if (!routineId || selected.length === 0) return;
    await addExercisesToRoutine(routineId, selected, {
      targetSets: 3,
      targetReps: 10,
      targetWeight: null,
      restSeconds: defaultRest,
    });
    // Vuelve al detalle de la rutina (cierra lista y categorías).
    router.dismissTo({ pathname: '/routine/[id]', params: { id: String(routineId) } });
  };

  const headerActions = [
    { icon: 'magnify', label: 'Buscar', onPress: () => setSearching(true) },
    { icon: 'sort-variant', label: 'Ordenar', onPress: () => setSortMenu(true) },
  ];

  return (
    <View style={styles.flex}>
      {searching ? (
        <Appbar.Header style={{ backgroundColor: theme.colors.app.background, height: 72 }}>
          <Searchbar
            placeholder={mode === 'search' ? 'Base de datos de ejercicios' : `Buscar en ${title}`}
            value={query}
            onChangeText={setQuery}
            autoFocus
            icon="arrow-left"
            onIconPress={() => {
              if (mode === 'search') router.back();
              else {
                setQuery('');
                setSearching(false);
              }
            }}
            style={[styles.searchbar, { backgroundColor: theme.colors.app.sheet }]}
            inputStyle={{ fontSize: 18 }}
          />
          <Menu
            visible={sortMenu}
            onDismiss={() => setSortMenu(false)}
            anchor={
              <Appbar.Action icon="sort-variant" onPress={() => setSortMenu(true)} accessibilityLabel="Ordenar" />
            }
          >
            {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
              <Menu.Item
                key={s}
                title={SORT_LABEL[s]}
                leadingIcon={sort === s ? 'check' : undefined}
                onPress={() => {
                  setSort(s);
                  setSortMenu(false);
                }}
              />
            ))}
          </Menu>
        </Appbar.Header>
      ) : (
        <View>
          <Header
            title={replaceId != null ? `Sustituir · ${title}` : title}
            actions={headerActions}
            menu={[
              {
                title: 'Crear ejercicio personalizado',
                leadingIcon: 'plus',
                onPress: () =>
                  router.push({
                    pathname: '/custom-exercise',
                    params: { group: params.group ?? '', routineId: params.routineId ?? '' },
                  }),
              },
              ...(selecting
                ? [
                    {
                      title: 'Seleccionar todos',
                      leadingIcon: 'check-all',
                      onPress: () => setSelected(items.map((i) => i.id)),
                    },
                  ]
                : []),
            ]}
          />
          {/* Menú de ordenación anclado bajo el icono */}
          <View style={styles.sortAnchor} pointerEvents="box-none">
            <Menu
              visible={sortMenu}
              onDismiss={() => setSortMenu(false)}
              anchor={<View style={{ width: 1, height: 1 }} />}
            >
              {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
                <Menu.Item
                  key={s}
                  title={SORT_LABEL[s]}
                  leadingIcon={sort === s ? 'check' : undefined}
                  onPress={() => {
                    setSort(s);
                    setSortMenu(false);
                  }}
                />
              ))}
            </Menu>
          </View>
        </View>
      )}

      <Sheet handle={false} style={{ marginTop: 4 }}>
        {data && items.length === 0 ? (
          <EmptyState
            icon={mode === 'favorites' ? 'star-outline' : mode === 'custom' ? 'account-outline' : 'magnify'}
            title={
              mode === 'favorites'
                ? 'Sin favoritos'
                : mode === 'custom'
                  ? 'Sin ejercicios personalizados'
                  : 'Sin resultados'
            }
            subtitle={
              mode === 'favorites'
                ? 'Mantén pulsado un ejercicio para marcarlo como favorito.'
                : mode === 'custom'
                  ? 'Crea uno desde el menú ⋮.'
                  : undefined
            }
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(e) => e.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: 12, paddingBottom: 140 + insets.bottom }}
            initialNumToRender={10}
            windowSize={7}
            renderItem={({ item }) => {
              const isSelected = selected.includes(item.id);
              return (
                <TouchableRipple
                  onPress={() => onPress(item)}
                  onLongPress={() => toggleFavorite(item)}
                  style={[styles.row, isSelected && { backgroundColor: theme.colors.app.tonal }]}
                  accessibilityState={{ selected: isSelected }}
                >
                  <>
                    <ExerciseImage exerciseId={item.id} imageUri={item.imageUri} size={58} selected={isSelected} />
                    <View style={styles.rowText}>
                      <Text style={styles.name} numberOfLines={2}>
                        {item.name}
                      </Text>
                      {mode !== 'group' && (
                        <Text style={{ color: theme.colors.app.muted, fontSize: 14 }}>
                          {MUSCLE_GROUP_LABEL[item.muscleGroup]}
                        </Text>
                      )}
                    </View>
                    <View style={styles.rowRight}>
                      {item.isFavorite ? (
                        <Icon source="star" size={24} color={theme.colors.app.star} />
                      ) : (
                        <View style={{ height: 24 }} />
                      )}
                      <Text style={[styles.date, { color: theme.colors.app.muted }]}>
                        {relativeDays(item.lastDoneAt)}
                      </Text>
                    </View>
                  </>
                </TouchableRipple>
              );
            }}
          />
        )}
      </Sheet>

      {/* Barra flotante de filtros por equipamiento */}
      <View style={[styles.filters, { bottom: insets.bottom + 12 }]} pointerEvents="box-none">
        {selecting && selected.length > 0 && (
          <FAB
            icon="check"
            label={`Añadir ${selected.length}`}
            onPress={confirm}
            style={[styles.confirm, { backgroundColor: theme.colors.primary }]}
            color={theme.colors.onPrimary}
          />
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {EQUIPMENT_FILTERS.map((eq) => {
            const active = equipment === eq;
            return (
              <View key={eq} style={styles.filterShadow}>
                <RoundButton
                  size={54}
                  background={active ? theme.colors.primary : theme.colors.app.tonal}
                  onPress={() => setEquipment(active ? null : eq)}
                  accessibilityLabel={`Filtrar por ${EQUIPMENT_LABEL[eq]}`}
                  label=""
                />
                <View pointerEvents="none" style={styles.filterIcon}>
                  <EquipmentIcon type={eq} color={active ? theme.colors.onPrimary : theme.colors.app.onTonal} />
                </View>
              </View>
            );
          })}
        </ScrollView>
        {equipment && (
          <Chip compact icon="close" onPress={() => setEquipment(null)} style={styles.filterChip}>
            {EQUIPMENT_LABEL[equipment]}
          </Chip>
        )}
      </View>

      <Portal>
        <Dialog visible={!!info} onDismiss={() => setInfo(null)} style={{ backgroundColor: theme.colors.app.sheet }}>
          {info && (
            <>
              <View style={{ alignItems: 'center', paddingTop: 8 }}>
                <ExerciseImage exerciseId={info.id} imageUri={info.imageUri} size={160} />
              </View>
              <Dialog.Title style={{ textAlign: 'center' }}>{info.name}</Dialog.Title>
              <Dialog.Content style={{ gap: 4 }}>
                <Text variant="bodyLarge">Grupo: {MUSCLE_GROUP_LABEL[info.muscleGroup]}</Text>
                {info.secondaryMuscles.length > 0 && (
                  <Text variant="bodyMedium" style={{ color: theme.colors.app.muted }}>
                    Secundarios: {info.secondaryMuscles.map((m) => MUSCLE_GROUP_LABEL[m]).join(', ')}
                  </Text>
                )}
                <Text variant="bodyMedium" style={{ color: theme.colors.app.muted }}>
                  Equipamiento: {info.equipment.map((e) => EQUIPMENT_LABEL[e]).join(', ') || '—'}
                </Text>
                {info.lastDoneAt != null && (
                  <Text variant="bodyMedium" style={{ color: theme.colors.app.muted }}>
                    Última vez: {relativeDays(info.lastDoneAt)} · {info.timesDone} sesiones
                  </Text>
                )}
              </Dialog.Content>
              <Dialog.Actions>
                {info.isCustom && (
                  <Button
                    onPress={() => {
                      const id = info.id;
                      setInfo(null);
                      router.push({ pathname: '/custom-exercise', params: { id } });
                    }}
                  >
                    Editar
                  </Button>
                )}
                <Button
                  icon={info.isFavorite ? 'star' : 'star-outline'}
                  onPress={async () => {
                    await toggleFavorite(info);
                    setInfo(null);
                  }}
                >
                  {info.isFavorite ? 'Quitar' : 'Favorito'}
                </Button>
                <Button
                  onPress={() => {
                    const id = info.id;
                    setInfo(null);
                    router.navigate({ pathname: '/stats', params: { exerciseId: id } });
                  }}
                >
                  Progreso
                </Button>
              </Dialog.Actions>
            </>
          )}
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={1800} style={{ marginBottom: 90 }}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchbar: { flex: 1, marginHorizontal: 8, borderRadius: 28 },
  sortAnchor: { position: 'absolute', right: 72, top: 64 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 16,
    minHeight: 82,
    paddingVertical: 6,
  },
  rowText: { flex: 1, marginLeft: 16, marginRight: 8 },
  name: { fontSize: 19, lineHeight: 24 },
  rowRight: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingVertical: 4,
    minWidth: 64,
  },
  date: { fontSize: 15 },
  filters: { position: 'absolute', left: 0, right: 0 },
  filterRow: { paddingHorizontal: 12, gap: 8 },
  filterShadow: {
    borderRadius: 27,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  filterIcon: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChip: { alignSelf: 'center', marginTop: 8 },
  confirm: { alignSelf: 'flex-end', marginRight: 16, marginBottom: 12 },
});
