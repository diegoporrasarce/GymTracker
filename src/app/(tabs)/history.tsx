import { View } from 'react-native';

import { Header } from '@/components/Header';
import { WorkoutHistory } from '@/components/WorkoutHistory';
import { listWorkouts } from '@/db/repos/workouts';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/store/settings';

export default function HistoryScreen() {
  const units = useSettings((s) => s.units);
  const { data } = useQuery(listWorkouts, []);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Historial" leftIcon={null} />
      {data && <WorkoutHistory workouts={data} units={units} />}
    </View>
  );
}
