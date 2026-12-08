import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Button, Dialog, Icon, IconButton, Menu, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ColorPickerDialog } from '@/components/ColorPicker';
import { RoundButton } from '@/components/ui';
import { DAY_LABELS } from '@/data/domain';
import { copyRoutineExercises, createRoutine, getRoutine, listRoutines, updateRoutine } from '@/db/repos/routines';
import type { RoutineWithLastDone } from '@/db/types';
import { importSharedExercises, parseSharedRoutine, type SharedRoutine } from '@/lib/routineShare';
import { ROUTINE_COLORS, useAppTheme } from '@/theme';

const PAD = 40;
const GAP = 8;

type CopySource = { kind: 'routine'; routine: RoutineWithLastDone } | { kind: 'shared'; data: SharedRoutine };

/** 2-crear-rutina.jpeg: bottom sheet modal sobre fondo oscurecido. */
export default function RoutineEditorScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // 5 chips por fila como en la captura.
  const CHIP = Math.min(60, Math.floor((width - PAD * 2 - GAP * 4) / 5));
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;

  const [name, setName] = useState('');
  const [label, setLabel] = useState<string>(DAY_LABELS[0]);
  const [color, setColor] = useState<string>(ROUTINE_COLORS[5]);
  const [routines, setRoutines] = useState<RoutineWithLastDone[]>([]);
  const [copyMenu, setCopyMenu] = useState(false);
  const [copySource, setCopySource] = useState<CopySource | null>(null);
  const [labelDialog, setLabelDialog] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  const [colorDialog, setColorDialog] = useState(false);
  const [snack, setSnack] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listRoutines().then(setRoutines).catch(console.warn);
    if (editingId) {
      getRoutine(editingId)
        .then((r) => {
          if (!r) return;
          setName(r.name);
          setLabel(r.label);
          setColor(r.color);
        })
        .catch(console.warn);
    }
  }, [editingId]);

  const isDay = (DAY_LABELS as readonly string[]).includes(label);
  const isPresetColor = (ROUTINE_COLORS as readonly string[]).includes(color);

  const close = () => router.back();

  const save = async () => {
    if (!name.trim() || saving) {
      if (!name.trim()) setSnack('Escribe un nombre para la rutina');
      return;
    }
    setSaving(true);
    try {
      const input = { name, label, color };
      if (editingId) {
        await updateRoutine(editingId, input);
        router.back();
        return;
      }
      const id = await createRoutine(input);
      if (copySource?.kind === 'routine') await copyRoutineExercises(copySource.routine.id, id);
      if (copySource?.kind === 'shared') await importSharedExercises(id, copySource.data);
      router.back();
      router.push({ pathname: '/routine/[id]', params: { id: String(id) } });
    } finally {
      setSaving(false);
    }
  };

  const pasteFromClipboard = async () => {
    setCopyMenu(false);
    const text = await Clipboard.getStringAsync();
    const data = parseSharedRoutine(text);
    if (!data) {
      setSnack('El portapapeles no contiene una rutina exportada');
      return;
    }
    setCopySource({ kind: 'shared', data });
    if (!name.trim()) setName(data.name);
    if (data.label) setLabel(data.label);
    if (data.color) setColor(data.color);
    setSnack(`Se copiarán ${data.exercises.length} ejercicios`);
  };

  const copyLabel =
    copySource?.kind === 'routine'
      ? `Copiará los ejercicios de «${copySource.routine.name}»`
      : copySource?.kind === 'shared'
        ? `Copiará ${copySource.data.exercises.length} ejercicios del portapapeles`
        : null;

  return (
    <View style={styles.flex}>
      <Animated.View entering={FadeIn.duration(180)} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <Pressable style={styles.flex} onPress={close} accessibilityLabel="Cerrar" />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.bottom}>
        <Animated.View
          entering={SlideInDown.duration(260)}
          style={[styles.sheet, { backgroundColor: theme.colors.elevation.level3, paddingBottom: insets.bottom + 24 }]}
        >
          <View style={styles.header}>
            <IconButton icon="close" size={30} onPress={close} accessibilityLabel="Cancelar" />
            <Text style={styles.title} numberOfLines={1}>
              {editingId ? 'Editar rutina de entreno' : 'Crear rutina de entreno'}
            </Text>
            <Pressable
              onPress={save}
              style={({ pressed }) => [
                styles.confirm,
                { backgroundColor: theme.colors.app.handle, opacity: pressed || saving ? 0.7 : 1 },
              ]}
              accessibilityLabel="Guardar"
              accessibilityRole="button"
            >
              <Icon source="check" size={30} color={theme.colors.onSurface} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <TextInput
              mode="outlined"
              label="Nombre"
              value={name}
              onChangeText={setName}
              style={[styles.input, { backgroundColor: theme.colors.elevation.level3 }]}
              outlineStyle={{ borderRadius: 6, borderWidth: 2 }}
              contentStyle={{ fontSize: 20 }}
              returnKeyType="done"
            />

            <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Etiqueta</Text>
            <View style={styles.grid}>
              {DAY_LABELS.map((d) => (
                <RoundButton
                  key={d}
                  label={d}
                  size={CHIP}
                  selected={label === d}
                  onPress={() => setLabel(d)}
                  background={label === d ? undefined : theme.colors.app.chip}
                />
              ))}
              <Menu
                visible={copyMenu}
                onDismiss={() => setCopyMenu(false)}
                anchor={
                  <RoundButton
                    icon="clipboard-outline"
                    size={CHIP}
                    selected={!!copySource}
                    background={copySource ? undefined : theme.colors.app.chip}
                    onPress={() => setCopyMenu(true)}
                    accessibilityLabel="Pegar o duplicar una rutina"
                  />
                }
              >
                <Menu.Item
                  leadingIcon="content-paste"
                  title="Pegar desde el portapapeles"
                  onPress={pasteFromClipboard}
                />
                {copySource && (
                  <Menu.Item
                    leadingIcon="close"
                    title="No copiar ejercicios"
                    onPress={() => {
                      setCopyMenu(false);
                      setCopySource(null);
                    }}
                  />
                )}
                {routines
                  .filter((r) => r.id !== editingId)
                  .map((r) => (
                    <Menu.Item
                      key={r.id}
                      leadingIcon="content-copy"
                      title={`Duplicar «${r.name}»`}
                      onPress={() => {
                        setCopyMenu(false);
                        setCopySource({ kind: 'routine', routine: r });
                        if (!name.trim()) setName(`${r.name} (copia)`);
                        setColor(r.color);
                      }}
                    />
                  ))}
              </Menu>
              <RoundButton
                label={isDay || !label ? '…' : label}
                size={CHIP}
                selected={!isDay && !!label}
                background={!isDay && !!label ? undefined : theme.colors.app.chip}
                onPress={() => {
                  setLabelDraft(isDay ? '' : label);
                  setLabelDialog(true);
                }}
                accessibilityLabel="Etiqueta personalizada"
              />
            </View>
            {copyLabel && (
              <Text variant="bodyMedium" style={{ color: theme.colors.primary, marginTop: 10 }}>
                {copyLabel}
              </Text>
            )}

            <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Color de resaltado</Text>
            <View style={styles.grid}>
              {ROUTINE_COLORS.map((c) => (
                <RoundButton
                  key={c}
                  size={CHIP}
                  background={c}
                  icon={color === c ? 'check' : undefined}
                  label={color === c ? undefined : ''}
                  color="#FFFFFF"
                  onPress={() => setColor(c)}
                  accessibilityLabel={`Color ${c}`}
                />
              ))}
              <RoundButton
                size={CHIP}
                background={isPresetColor ? '#9E9E9E' : color}
                icon={isPresetColor ? 'dots-horizontal' : 'check'}
                color="#FFFFFF"
                onPress={() => setColorDialog(true)}
                accessibilityLabel="Color personalizado"
              />
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog visible={labelDialog} onDismiss={() => setLabelDialog(false)}>
          <Dialog.Title>Etiqueta personalizada</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              label="Etiqueta (máx. 4 caracteres)"
              value={labelDraft}
              onChangeText={(t) => setLabelDraft(t.slice(0, 4))}
              autoFocus
              maxLength={4}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setLabelDialog(false)}>Cancelar</Button>
            <Button
              onPress={() => {
                setLabel(labelDraft.trim());
                setLabelDialog(false);
              }}
            >
              Aceptar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      {colorDialog && (
        <ColorPickerDialog
          visible
          initial={color}
          onDismiss={() => setColorDialog(false)}
          onSelect={(c) => {
            setColor(c);
            setColorDialog(false);
          }}
        />
      )}
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2500}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 6, paddingRight: 6, paddingTop: 6 },
  title: { flex: 1, fontSize: 24, marginLeft: 4 },
  confirm: { width: 64, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: PAD, paddingTop: 20 },
  input: { fontSize: 20 },
  label: { fontSize: 18, marginTop: 28, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
