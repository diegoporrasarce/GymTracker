import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Header } from '@/components/Header';
import { WorkoutHistory } from '@/components/WorkoutHistory';
import { getRoutine } from '@/db/repos/routines';
import { listWorkouts } from '@/db/repos/workouts';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';

/** Historial filtrado por rutina (icono de calendario de 3-rutina.jpeg). */
export default function RoutineHistoryScreen() {
  const units = useSettings((s) => s.units);
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const { data: routine } = useQuery(() => getRoutine(routineId), [routineId]);
  const { data } = useQuery(async () => (await listWorkouts()).filter((w) => w.routineId === routineId), [routineId]);
  return (
    <View style={{ flex: 1 }}>
      <Header title={routine ? `Historial · ${routine.name}` : 'Historial'} />
      {data && <WorkoutHistory workouts={data} units={units} />}
    </View>
  );
}
