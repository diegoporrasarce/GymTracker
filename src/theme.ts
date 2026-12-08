import { MD3DarkTheme, MD3LightTheme, useTheme, type MD3Theme } from 'react-native-paper';

/**
 * Paleta extraída de las capturas de `docs/referencias`.
 * Los colores "de app" (verde de iniciar, rojo del FAB, rosa de la tarjeta…)
 * se exponen en `theme.colors.app` para no mezclarlos con los roles M3.
 */
export type AppColors = {
  /** Fondo gris muy claro de las pantallas (#F0EFF4). */
  background: string;
  /** Superficie blanca de listas con esquinas superiores de 28 px. */
  sheet: string;
  /** Handle gris de las superficies. */
  handle: string;
  /** Chips grises sobre el bottom sheet (2-crear-rutina.jpeg). */
  chip: string;
  /** Handle ⋮⋮ de las filas reordenables. */
  dragHandle: string;
  /** Círculos grises (imágenes, botones − / +, chips no seleccionados). */
  circle: string;
  /** Tarjeta destacada rosa de Inicio. */
  highlight: string;
  onHighlight: string;
  /** Tarjeta y botón "Iniciar entrenamiento". */
  start: string;
  startContainer: string;
  onStartContainer: string;
  /** FAB rojo ✓ de la sesión. */
  record: string;
  /** Estrella de favorito. */
  star: string;
  /** Músculo resaltado en las siluetas. */
  muscle: string;
  /** Línea de las gráficas (validada con la skill dataviz contra la superficie). */
  chart: string;
  /** Trazo de las siluetas. */
  outline: string;
  /** Texto secundario (fechas, "Series 3 Peso…"). */
  muted: string;
  /** Valores objetivo / anteriores en la tabla de series. */
  faded: string;
  /** Pill del tab activo y FAB tonal. */
  tonal: string;
  onTonal: string;
};

export type AppTheme = MD3Theme & { colors: MD3Theme['colors'] & { app: AppColors } };

const lightApp: AppColors = {
  background: '#F0EFF4',
  sheet: '#FAF8FD',
  handle: '#DADAE0',
  dragHandle: '#BDBDC6',
  chip: '#DCDBE1',
  circle: '#E9E8EE',
  highlight: '#EFD6D8',
  onHighlight: '#D9453B',
  start: '#4CA82A',
  startContainer: '#CFE5D0',
  onStartContainer: '#4CA82A',
  record: '#DA4335',
  star: '#F9C02E',
  muscle: '#5B8DEF',
  chart: '#3E7BE6',
  outline: '#3C3C44',
  muted: '#5F5F68',
  faded: '#9A9AA2',
  tonal: '#DCE3F9',
  onTonal: '#2B4378',
};

const darkApp: AppColors = {
  background: '#121318',
  sheet: '#1B1C22',
  handle: '#45464F',
  dragHandle: '#5A5B64',
  chip: '#33343B',
  circle: '#2A2B32',
  highlight: '#4A2B2D',
  onHighlight: '#FFB4AB',
  start: '#6CC24A',
  startContainer: '#22361F',
  onStartContainer: '#8FD872',
  record: '#E5554A',
  star: '#F9C02E',
  muscle: '#7FA6F5',
  chart: '#5B8DEF',
  outline: '#C6C6D0',
  muted: '#A8A8B2',
  faded: '#6E6E78',
  tonal: '#2B3A5E',
  onTonal: '#D8E2FF',
};

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: 7, // 28 px en superficies grandes (roundness × 4)
  colors: {
    ...MD3LightTheme.colors,
    primary: '#435A92',
    onPrimary: '#FFFFFF',
    primaryContainer: '#DCE3F9',
    onPrimaryContainer: '#2B4378',
    secondaryContainer: '#DCE3F9',
    onSecondaryContainer: '#1A2B4D',
    background: lightApp.background,
    surface: lightApp.sheet,
    surfaceVariant: lightApp.circle,
    onSurface: '#1B1B21',
    onSurfaceVariant: '#45464F',
    outline: '#75777F',
    error: '#DA4335',
    elevation: {
      ...MD3LightTheme.colors.elevation,
      level0: 'transparent',
      level1: '#F6F4FA',
      level2: '#F0EFF4',
      level3: '#EEEDF4',
      level4: '#EBEAF1',
      level5: '#E8E7EF',
    },
    app: lightApp,
  },
};

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: 7,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#B1C5FF',
    onPrimary: '#152E60',
    primaryContainer: '#2B4378',
    onPrimaryContainer: '#DCE3F9',
    secondaryContainer: '#2B3A5E',
    onSecondaryContainer: '#D8E2FF',
    background: darkApp.background,
    surface: darkApp.sheet,
    surfaceVariant: darkApp.circle,
    onSurface: '#E3E2E9',
    onSurfaceVariant: '#C5C6D0',
    error: '#FFB4AB',
    elevation: {
      ...MD3DarkTheme.colors.elevation,
      level0: 'transparent',
      level1: '#1B1C22',
      level2: '#202128',
      level3: '#24252C',
      level4: '#26272E',
      level5: '#292A31',
    },
    app: darkApp,
  },
};

/** Colores de resaltado de rutina (2-crear-rutina.jpeg). */
export const ROUTINE_COLORS = [
  '#C09A17',
  '#4ED2E3',
  '#75B87B',
  '#03BFA6',
  '#E06153',
  '#F9A826',
  '#9575CD',
  '#F0628F',
  '#FDD43A',
] as const;

export const ROUTINE_COLOR = {
  red: '#E06153',
  teal: '#03BFA6',
  pink: '#F0628F',
  orange: '#F9A826',
} as const;

export const useAppTheme = () => useTheme<AppTheme>();
