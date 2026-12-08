# GymTracker — Plan

App móvil (Expo SDK 58 + expo-router + react-native-paper M3) para registrar entrenos de gimnasio.
Fuente de verdad visual: `docs/referencias/*.jpeg` (las capturas son `.jpeg`, no `.png`).

## Análisis de las capturas

| Captura | Elementos clave |
|---|---|
| 1-inicio | Fondo `#F0EFF4`; search bar blanca píldora (alto ≈56, radio 28) con lupa y ⋮; tarjeta rosa `#EFD6D8` radio 28 con texto rojo `#D9453B`; título "Plan de entrenamiento" (titleMedium); superficie `#FAF8FD` con radio superior 28 y handle gris; filas de ≈ 88 px: handle ⋮⋮ gris, círculo 64 px con etiqueta blanca (titleLarge, bold), nombre (≈ 22 sp), fecha relativa abajo a la derecha (bodyMedium gris); FAB lápiz `#DCE3F9` radio 16; bottom nav M3 con pill `#DCE3F9` en activo. |
| 2-crear-rutina | Scrim oscuro; sheet `#EEEDF4` radio 28 arriba; ✕, título (headlineSmall), ✓ en pill gris; TextField outlined primario `#435A92`; chips circulares 60 px gris `#DCDCE2`, seleccionado `#435A92` con texto blanco; 10 colores en cuadrícula 5×2 (60 px). |
| 3-rutina | AppBar con título truncado + calendario, compartir, ⋮; tarjeta verde `#CFE5D0` radio 28; botón ▶ verde `#4CA82A` 64 px; "Iniciar entrenamiento" verde bold y "37 min"; icono ajustes (tune) verde; lista sobre superficie con radio 28: handle, imagen circular 64 px fondo gris, chevron amarillo/verde por grupo, nombre (2 líneas), "Series 3 Peso 27 Reps 10" gris; a la derecha fecha y ⇄; FAB "+". |
| 4-anadir-ejercicio | AppBar "Añadir ejercicios", buscar, ⋮; filas 64 px con círculo gris + icono (estrella azul, persona roja, siluetas con músculo azul `#5B8DEF`). |
| 5-grupo-muscular | AppBar con buscar/ordenar/⋮; filas con imagen, nombre 2 líneas, estrella amarilla `#F9C02E` arriba derecha, fecha abajo; barra flotante de chips circulares `#DCE3F9` con iconos de equipamiento. |
| 6-entrenamiento | AppBar: portapapeles, título, gráfico, lápiz, ⋮; fila de controles (brillo, ⏳ 180 s, ⏱ 0 min, 💬); carrusel imagen + tabla Serie/Peso/Reps con objetivo en gris, "H" y "-7D"; dots de página; "Serie ▾ 1/3", nombre ▾; Peso/Reps grandes con −/+ circulares grises; FAB rojo `#DA4335` 80 px. |

## Decisiones ante ambigüedades
- **Etiqueta de objetivo**: la captura dice "Vist.", pero el enunciado pide "Obj." → se usa "Obj.".
- **Tarjeta rosa**: muestra "Último entreno: hace X días" (o "Aún no hay entrenos") y lleva a Historial.
- **Persistencia**: repositorios propios tipados sobre `expo-sqlite` (sin Drizzle, para evitar plugins de babel/metro de ficheros `.sql`) y migraciones versionadas con `PRAGMA user_version`.
- **Ajustes** guardados en una tabla `settings` (clave/valor) para que entren en el backup JSON.
- **Filtro de imagen desaturado**: se aplica al generar el catálogo con `sharp` (`modulate({ saturation })` + fondo gris claro), porque el `filter` de estilo no es fiable en iOS. Las imágenes personalizadas se muestran tal cual.
- **Equipamiento** almacenado como lista (`dumbbell,bench`) para que un ejercicio pueda aparecer en "mancuerna" y "banco" a la vez. "Disco" = ejercicios con disco (`plate`).
- **Grupos musculares** (mapa desde free-exercise-db): traps→Trapecio, shoulders→Hombro, chest→Pecho, triceps→Tríceps, biceps→Bíceps, forearms→Antebrazo, abdominals→Abs, lats/middle back→Espalda, lower back→Lumbar, glutes→Glúteos, quadriceps→Cuádriceps, hamstrings→Isquiotibiales, adductors/abductors→Aductores/Abductores, calves→Gemelos, category cardio→Cardio.
- **Equivalencias de imagen para las rutinas por defecto** (se mantiene el nombre del usuario):
  - Press de Pecho Plano con Mancuernas → `Dumbbell_Bench_Press`
  - Press de Pecho Inclinado → `Barbell_Incline_Bench_Press_-_Medium_Grip`
  - Pec Fly (Mariposa en Máquina) → `Butterfly`
  - Elevaciones Laterales con Mancuernas → `Side_Lateral_Raise`
  - Press Militar → `Standing_Military_Press`
  - Extensión de Tríceps en Polea con Agarre en V → `Triceps_Pushdown_-_V-Bar_Attachment`
  - Extensión de Tríceps sobre la Cabeza con Cuerda en Polea → `Cable_Rope_Overhead_Triceps_Extension`
  - Jalón al Pecho con Agarre Neutro → `V-Bar_Pulldown`
  - Remo con Agarre Cerrado → `Seated_Cable_Rows`
  - Remo con Agarre Horizontal → `Leverage_High_Row` (agarre horizontal/prono en máquina)
  - Pull Over → `Straight-Arm_Pulldown` (pull over en polea)
  - Encogimientos de Trapecio en Polea → `Cable_Shrugs`
  - Curl de Bíceps en Banco Inclinado con Mancuernas → `Incline_Dumbbell_Curl`
  - Curl Martillo → `Hammer_Curls`
  - Sentadilla Hack (Jaca) → `Hack_Squat`
  - Extensión de Cuádriceps → `Leg_Extensions`
  - Curl Femoral → `Lying_Leg_Curls`
  - Abducción / Aducción de Cadera en Máquina → `Thigh_Abductor` / `Thigh_Adductor`
  - Elevación de Gemelos → `Standing_Calf_Raises`
- **Duración estimada** = Σ series × (40 s por serie + descanso) redondeado a minutos.
- **Notificación de fin de descanso**: `expo-notifications` (local, funciona en Expo Go) + `Vibration`.
- **Sesión activa persistida** con `zustand/persist` sobre `expo-sqlite/kv-store`, y las series se guardan en SQLite al registrarlas.
- **Seed**: además de comprobar que no hay rutinas, se guarda la marca `seeded` en `settings` para no recrearlas si el usuario borra todas.
- **Colores de resaltado**: la captura muestra 9 colores + "…" (10 círculos); se replican tal cual.
- **Selector de color libre**: rueda de tonos + luminosidad hecha con `react-native-svg` (sin dependencias nativas extra).
- **Borrar un ejercicio personalizado** borra también su historial (claves foráneas en cascada); el diálogo lo avisa.
- **Colores de gráficas**: una sola serie por gráfica (sin leyenda), línea `#3E7BE6` en claro y `#5B8DEF` en oscuro,
  validados contra la superficie de cada modo; tooltip al tocar y vista de tabla alternativa.
- **1RM estimado** con la fórmula de Epley: `peso × (1 + reps / 30)`.
- **Estadísticas** sin ejercicio elegido: se muestra el último ejercicio entrenado.
- **Medidas corporales**: el peso se guarda siempre en kg y se convierte al mostrar; el resto en cm.
  Al crear un registro se rellenan los valores del último para editar solo lo que cambia.
- **Copia de seguridad**: JSON con rutinas, historial terminado, medidas, ejercicios personalizados, favoritos
  del catálogo y ajustes. El catálogo no se exporta (va con la app). Importar sustituye los datos actuales en una
  transacción; las filas que apuntan a ejercicios inexistentes se descartan. No se puede importar con un entreno en curso.
  Las fotos de ejercicios personalizados no viajan en el JSON.
- **Cambiar de unidades** ajusta el incremento a 2,5 kg o 5 lb.
- **Plataformas**: solo iOS y Android (`expo export` no genera web).

## Navegación (expo-router, rutas en `src/app`)
```
src/app/
  _layout.tsx                 Providers (Paper, GestureHandler, DB) + Stack raíz
  (tabs)/_layout.tsx          Bottom navigation (Entreno, Estadísticas, Historial, Cuerpo, Más)
  (tabs)/index.tsx            1. Inicio
  (tabs)/stats.tsx | history.tsx | body.tsx | more.tsx
  routine/[id]/index.tsx      3. Detalle rutina
  routine/[id]/history.tsx    Historial de la rutina
  routine-editor.tsx          2. Crear/editar rutina (transparentModal, bottom sheet)
  add-exercises/[routineId].tsx      4. Categorías
  exercise-list.tsx           5. Lista de grupo / favoritos / personalizados / búsqueda global (?mode=&group=&routineId=)
  custom-exercise.tsx         Crear ejercicio personalizado
  workout/index.tsx           6. Sesión activa
  workout/summary.tsx         Resumen al terminar
  workout-detail/[id].tsx     Detalle de un entreno (editar/borrar series)
```

## Componentes
`RoutineCircle`, `ExerciseAvatar`, `MuscleIcon` (SVG), `RelativeDate`, `DragHandle`, `Surface28` (superficie con radio superior y handle), `RoundIconButton`, `ColorPicker`, `EmptyState`, `StepperField`, `SetTable`, `PageDots`, `EquipmentChips`.

## Modelo de datos (SQLite)
- `exercises(id TEXT PK, name, muscle_group, secondary_muscles JSON, equipment CSV, image_key, image_uri, is_custom, is_favorite, created_at)`
- `routines(id INTEGER PK, name, label, color, position, created_at)`
- `routine_exercises(id PK, routine_id FK, exercise_id FK, position, target_sets, target_weight NULL, target_reps, rest_seconds)`
- `workouts(id PK, routine_id NULL, started_at, ended_at NULL, note)`
- `workout_sets(id PK, workout_id FK, exercise_id FK, set_number, weight, reps, completed, created_at)`
- `body_measurements(id PK, date, body_weight, chest, waist, hips, arm, thigh)`
- `settings(key PK, value)` → `units` (kg/lb), `defaultRest` (180), `weightIncrement` (2.5), `theme` (system/light/dark)

Seed: solo si `routines` está vacía → 4 rutinas (Mar/Jue/Vie/Sáb) sin historial.

## Fases
1. Plan (este documento)
2. Scaffold, tema, navegación, BD + seed
3. Catálogo de ejercicios (`scripts/build-exercise-catalog.ts`)
4. Pantallas 1→6
5. Tabs secundarios
6. Verificación (`tsc`, `expo-doctor`, `expo export`)
7. README
