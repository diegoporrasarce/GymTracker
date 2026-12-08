import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { IconButton, SegmentedButtons, Text, TouchableRipple } from 'react-native-paper';

import type { Units, WorkoutListItem } from '@/db/types';
import { useAppTheme } from '@/theme';
import { formatDate, formatDuration, formatTime, formatVolume, relativeDays } from '@/utils/format';

import { EmptyState, RoutineCircle } from './ui';

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const WEEK_HEADER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const monthKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}`;
};
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Lista de entrenos agrupada por mes, con vista calendario opcional. */
export function WorkoutHistory({
  workouts,
  units,
  header,
}: {
  workouts: WorkoutListItem[];
  units: Units;
  header?: React.ReactElement;
}) {
  const [view, setView] = useState<'list' | 'calendar'>('list');

  if (workouts.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <EmptyState
          icon="history"
          title="Sin entrenos todavía"
          subtitle="Cuando completes un entreno aparecerá aquí con su duración, series y volumen."
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {header}
      <SegmentedButtons
        value={view}
        onValueChange={(v) => setView(v as 'list' | 'calendar')}
        density="small"
        style={styles.toggle}
        buttons={[
          { value: 'list', label: 'Lista', icon: 'format-list-bulleted' },
          { value: 'calendar', label: 'Calendario', icon: 'calendar-month-outline' },
        ]}
      />
      {view === 'list' ? (
        <ListView workouts={workouts} units={units} />
      ) : (
        <CalendarView workouts={workouts} units={units} />
      )}
    </View>
  );
}

function ListView({ workouts, units }: { workouts: WorkoutListItem[]; units: Units }) {
  const theme = useAppTheme();
  const sections = useMemo(() => {
    const map = new Map<string, { title: string; data: WorkoutListItem[] }>();
    for (const w of workouts) {
      const k = monthKey(w.startedAt);
      const d = new Date(w.startedAt);
      if (!map.has(k)) map.set(k, { title: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`, data: [] });
      map.get(k)!.data.push(w);
    }
    return [...map.values()];
  }, [workouts]);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(w) => String(w.id)}
      contentContainerStyle={{ paddingBottom: 32 }}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <Text style={[styles.month, { color: theme.colors.onSurfaceVariant }]}>{section.title}</Text>
      )}
      renderItem={({ item }) => <WorkoutRow item={item} units={units} />}
    />
  );
}

export function WorkoutRow({ item, units }: { item: WorkoutListItem; units: Units }) {
  const theme = useAppTheme();
  return (
    <TouchableRipple
      onPress={() => router.push({ pathname: '/workout-detail/[id]', params: { id: String(item.id) } })}
      style={[styles.row, { backgroundColor: theme.colors.app.sheet }]}
      accessibilityRole="button"
    >
      <>
        <RoutineCircle label={item.routineLabel ?? '•'} color={item.routineColor ?? theme.colors.app.faded} size={52} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={{ fontSize: 18 }} numberOfLines={1}>
            {item.routineName ?? 'Entreno libre'}
          </Text>
          <Text style={{ color: theme.colors.app.muted }}>
            {formatDate(item.startedAt)} · {formatTime(item.startedAt)}
          </Text>
          <Text style={{ color: theme.colors.app.muted }}>
            {item.endedAt ? formatDuration(item.endedAt - item.startedAt) : '—'} · {item.setCount} series ·{' '}
            {formatVolume(item.volume, units)}
          </Text>
        </View>
        <Text style={{ color: theme.colors.app.muted, alignSelf: 'flex-start', marginTop: 4 }}>
          {relativeDays(item.startedAt)}
        </Text>
      </>
    </TouchableRipple>
  );
}

function CalendarView({ workouts, units }: { workouts: WorkoutListItem[]; units: Units }) {
  const theme = useAppTheme();
  const [cursor, setCursor] = useState(() => {
    const d = new Date(workouts[0]?.startedAt ?? Date.now());
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, WorkoutListItem[]>();
    for (const w of workouts) {
      const k = dayKey(new Date(w.startedAt));
      map.set(k, [...(map.get(k) ?? []), w]);
    }
    return map;
  }, [workouts]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // lunes primero
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const todayKey = dayKey(new Date());
  const selectedWorkouts = selected ? (byDay.get(selected) ?? []) : [];
  const monthCount = workouts.filter((w) => monthKey(w.startedAt) === `${year}-${month}`).length;

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 32 }}>
      <View style={styles.calHeader}>
        <IconButton
          icon="chevron-left"
          onPress={() => setCursor(new Date(year, month - 1, 1))}
          accessibilityLabel="Mes anterior"
        />
        <View style={{ alignItems: 'center' }}>
          <Text variant="titleMedium">
            {MONTH_NAMES[month]} {year}
          </Text>
          <Text style={{ color: theme.colors.app.muted, fontSize: 13 }}>
            {monthCount} {monthCount === 1 ? 'entreno' : 'entrenos'}
          </Text>
        </View>
        <IconButton
          icon="chevron-right"
          onPress={() => setCursor(new Date(year, month + 1, 1))}
          accessibilityLabel="Mes siguiente"
        />
      </View>
      <View style={styles.week}>
        {WEEK_HEADER.map((d) => (
          <Text key={d} style={[styles.weekDay, { color: theme.colors.app.muted }]}>
            {d}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((day, i) => {
          if (day == null) return <View key={`e${i}`} style={styles.cell} />;
          const k = `${year}-${month}-${day}`;
          const ws = byDay.get(k) ?? [];
          const isSel = selected === k;
          return (
            <Pressable
              key={k}
              style={styles.cell}
              onPress={() => setSelected(ws.length ? k : null)}
              accessibilityLabel={`${day} ${MONTH_NAMES[month]}: ${ws.length} entrenos`}
            >
              <View
                style={[
                  styles.dayCircle,
                  ws.length > 0 && { backgroundColor: ws[0].routineColor ?? theme.colors.primary },
                  isSel && { borderWidth: 2, borderColor: theme.colors.onSurface },
                  k === todayKey && ws.length === 0 && { borderWidth: 1, borderColor: theme.colors.primary },
                ]}
              >
                <Text
                  style={{
                    color: ws.length ? '#FFFFFF' : theme.colors.onSurface,
                    fontWeight: ws.length ? '700' : '400',
                  }}
                >
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {selectedWorkouts.map((w) => (
        <WorkoutRow key={w.id} item={w} units={units} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  toggle: { marginHorizontal: 16, marginBottom: 8 },
  month: { fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 6, marginHorizontal: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 24,
  },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  weekDay: { flex: 1, textAlign: 'center', fontSize: 13, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
