import { router, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { Icon, Text, TouchableRipple } from 'react-native-paper';

import { Header } from '@/components/Header';
import { MuscleIcon } from '@/components/MuscleIcon';
import { Sheet } from '@/components/ui';
import { MUSCLE_GROUP_LABEL, MUSCLE_GROUPS, type MuscleGroup } from '@/data/domain';
import { useAppTheme } from '@/theme';

type Category =
  | { key: 'favorites'; label: string }
  | { key: 'custom'; label: string }
  | { key: MuscleGroup; label: string; group: MuscleGroup };

const CATEGORIES: Category[] = [
  { key: 'favorites', label: 'Favoritos' },
  { key: 'custom', label: 'Ejercicios personalizados' },
  ...MUSCLE_GROUPS.map((g) => ({ key: g, label: MUSCLE_GROUP_LABEL[g], group: g })),
];

/** 4-anadir-ejercicio.jpeg */
export default function AddExercisesScreen() {
  const theme = useAppTheme();
  const { routineId } = useLocalSearchParams<{ routineId: string }>();

  const open = (c: Category) => {
    const mode = c.key === 'favorites' ? 'favorites' : c.key === 'custom' ? 'custom' : 'group';
    router.push({
      pathname: '/exercise-list',
      params: { mode, routineId, ...('group' in c ? { group: c.group } : {}) },
    });
  };

  return (
    <View style={styles.flex}>
      <Header
        title="Añadir ejercicios"
        actions={[
          {
            icon: 'magnify',
            label: 'Buscar',
            onPress: () => router.push({ pathname: '/exercise-list', params: { mode: 'search', routineId } }),
          },
        ]}
        menu={[
          {
            title: 'Crear ejercicio personalizado',
            leadingIcon: 'plus',
            onPress: () => router.push({ pathname: '/custom-exercise', params: { routineId } }),
          },
        ]}
      />
      <Sheet handle={false} style={{ marginTop: 4 }}>
        <FlatList
          data={CATEGORIES}
          keyExtractor={(c) => c.key}
          contentContainerStyle={{ paddingVertical: 12, paddingBottom: 32 }}
          renderItem={({ item }) => (
            <TouchableRipple onPress={() => open(item)} style={styles.row} accessibilityRole="button">
              <>
                <View style={[styles.circle, { backgroundColor: theme.colors.app.circle }]}>
                  {item.key === 'favorites' ? (
                    <Icon source="star-outline" size={30} color={theme.colors.app.muscle} />
                  ) : item.key === 'custom' ? (
                    <Icon source="account-outline" size={30} color={theme.colors.app.onHighlight} />
                  ) : (
                    <MuscleIcon group={item.key} size={70} />
                  )}
                </View>
                <Text style={styles.label}>{item.label}</Text>
              </>
            </TouchableRipple>
          )}
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 82 },
  circle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: { fontSize: 20, marginLeft: 16 },
});
