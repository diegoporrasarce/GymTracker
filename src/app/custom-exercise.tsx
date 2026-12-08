import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, HelperText, Portal, Text, TextInput } from 'react-native-paper';

import { ExerciseImage } from '@/components/ExerciseImage';
import { Header } from '@/components/Header';
import { MuscleIcon } from '@/components/MuscleIcon';
import { Sheet } from '@/components/ui';
import {
  EQUIPMENT,
  EQUIPMENT_LABEL,
  MUSCLE_GROUP_LABEL,
  MUSCLE_GROUPS,
  type Equipment,
  type MuscleGroup,
} from '@/data/domain';
import { createCustomExercise, deleteCustomExercise, getExercise, updateCustomExercise } from '@/db/repos/exercises';
import { addExercisesToRoutine } from '@/db/repos/routines';
import { useSettings } from '@/store/settings';
import { useAppTheme } from '@/theme';

/** Copia la foto elegida al directorio de la app para que no dependa de la caché del selector. */
function persistImage(uri: string): string {
  const dir = new Directory(Paths.document, 'custom-exercises');
  dir.create({ intermediates: true, idempotent: true });
  const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = new File(dir, `${Date.now().toString(36)}.${ext}`);
  new File(uri).copy(dest);
  return dest.uri;
}

function removeImage(uri: string | null) {
  if (!uri || !uri.includes('custom-exercises')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // La imagen ya no existe: nada que limpiar.
  }
}

export default function CustomExerciseScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ id?: string; group?: string; routineId?: string }>();
  const editingId = params.id || null;
  const routineId = params.routineId ? Number(params.routineId) : null;
  const defaultRest = useSettings((s) => s.defaultRest);

  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup>(
    MUSCLE_GROUPS.includes(params.group as MuscleGroup) ? (params.group as MuscleGroup) : 'chest',
  );
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!editingId) return;
    getExercise(editingId).then((e) => {
      if (!e) return;
      setName(e.name);
      setGroup(e.muscleGroup);
      setEquipment(e.equipment);
      setImageUri(e.imageUri);
      setOriginalImage(e.imageUri);
    });
  }, [editingId]);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) setImageUri(result.assets[0].uri);
  };

  const valid = name.trim().length > 0;

  const save = async () => {
    setTouched(true);
    if (!valid) return;
    let finalImage = imageUri;
    if (imageUri && imageUri !== originalImage) finalImage = persistImage(imageUri);
    if (originalImage && finalImage !== originalImage) removeImage(originalImage);
    const input = { name: name.trim(), muscleGroup: group, equipment, imageUri: finalImage };
    if (editingId) {
      await updateCustomExercise(editingId, input);
    } else {
      const id = await createCustomExercise(input);
      if (routineId) {
        await addExercisesToRoutine(routineId, [id], {
          targetSets: 3,
          targetReps: 10,
          targetWeight: null,
          restSeconds: defaultRest,
        });
      }
    }
    router.back();
  };

  const remove = async () => {
    if (!editingId) return;
    setConfirmDelete(false);
    await deleteCustomExercise(editingId);
    removeImage(originalImage);
    router.back();
  };

  const toggleEquipment = (eq: Equipment) =>
    setEquipment((prev) => (prev.includes(eq) ? prev.filter((x) => x !== eq) : [...prev, eq]));

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        title={editingId ? 'Editar ejercicio' : 'Nuevo ejercicio'}
        actions={[
          ...(editingId ? [{ icon: 'delete-outline', label: 'Eliminar', onPress: () => setConfirmDelete(true) }] : []),
          { icon: 'check', label: 'Guardar', onPress: save },
        ]}
      />
      <Sheet handle={false} style={{ marginTop: 4 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.imageRow}>
            {imageUri ? (
              <ExerciseImage exerciseId="" imageUri={imageUri} size={112} />
            ) : (
              <View style={[styles.placeholder, { backgroundColor: theme.colors.app.circle }]}>
                <MuscleIcon group={group} size={96} />
              </View>
            )}
            <View style={{ gap: 8, marginLeft: 16 }}>
              <Button mode="contained-tonal" icon="image-outline" onPress={pickImage}>
                {imageUri ? 'Cambiar foto' : 'Elegir foto'}
              </Button>
              {imageUri && (
                <Button icon="close" onPress={() => setImageUri(null)}>
                  Quitar foto
                </Button>
              )}
            </View>
          </View>

          <TextInput
            mode="outlined"
            label="Nombre"
            value={name}
            onChangeText={setName}
            onBlur={() => setTouched(true)}
            error={touched && !valid}
            style={{ backgroundColor: theme.colors.app.sheet }}
          />
          <HelperText type="error" visible={touched && !valid}>
            El nombre es obligatorio
          </HelperText>

          <Text variant="titleMedium" style={styles.section}>
            Grupo muscular
          </Text>
          <View style={styles.chips}>
            {MUSCLE_GROUPS.map((g) => (
              <Chip
                key={g}
                selected={group === g}
                showSelectedCheck={false}
                onPress={() => setGroup(g)}
                mode="outlined"
                style={group === g ? { backgroundColor: theme.colors.app.tonal } : undefined}
              >
                {MUSCLE_GROUP_LABEL[g]}
              </Chip>
            ))}
          </View>

          <Text variant="titleMedium" style={styles.section}>
            Equipamiento
          </Text>
          <View style={styles.chips}>
            {EQUIPMENT.map((eq) => (
              <Chip
                key={eq}
                selected={equipment.includes(eq)}
                onPress={() => toggleEquipment(eq)}
                mode="outlined"
                style={equipment.includes(eq) ? { backgroundColor: theme.colors.app.tonal } : undefined}
              >
                {EQUIPMENT_LABEL[eq]}
              </Chip>
            ))}
          </View>

          <Button mode="contained" onPress={save} style={{ marginTop: 28 }} contentStyle={{ height: 52 }}>
            {editingId ? 'Guardar cambios' : routineId ? 'Crear y añadir a la rutina' : 'Crear ejercicio'}
          </Button>
        </ScrollView>
      </Sheet>

      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>¿Eliminar ejercicio?</Dialog.Title>
          <Dialog.Content>
            <Text>Se quitará de tus rutinas y se borrarán también sus series registradas en el historial.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={remove}>
              Eliminar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  imageRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  placeholder: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 12, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
