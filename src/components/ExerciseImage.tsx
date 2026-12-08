import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from 'react-native-paper';

import { EXERCISE_IMAGES } from '@/data/exercises';
import { useAppTheme } from '@/theme';

type Props = {
  exerciseId: string;
  imageUri?: string | null;
  size?: number;
  /** `false` para la imagen grande de la sesión (sin círculo). */
  round?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Imagen del ejercicio recortada en círculo sobre fondo gris claro (3-rutina.jpeg). */
function ExerciseImageBase({ exerciseId, imageUri, size = 64, round = true, selected = false, style }: Props) {
  const theme = useAppTheme();
  const source = imageUri ? { uri: imageUri } : EXERCISE_IMAGES[exerciseId];
  const radius = round ? size / 2 : 24;
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: radius, backgroundColor: theme.colors.app.circle },
        styles.container,
        style,
      ]}
    >
      {source ? (
        <Image
          source={source}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={120}
          recyclingKey={exerciseId}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Icon source="dumbbell" size={size * 0.42} color={theme.colors.app.muted} />
      )}
      {selected && (
        <View style={[StyleSheet.absoluteFill, styles.selected, { backgroundColor: theme.colors.primary + 'CC' }]}>
          <Icon source="check" size={size * 0.45} color={theme.colors.onPrimary} />
        </View>
      )}
    </View>
  );
}

export const ExerciseImage = memo(ExerciseImageBase);

const styles = StyleSheet.create({
  container: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  selected: { alignItems: 'center', justifyContent: 'center' },
});
