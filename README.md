# GymTracker

App móvil para registrar entrenamientos de gimnasio: rutinas por día, catálogo de ejercicios con imágenes,
sesión de entrenamiento con temporizador de descanso, historial, estadísticas y medidas corporales.
Todo funciona sin conexión y los datos se guardan solo en el dispositivo (SQLite).

Hecha con **Expo SDK 58**, **expo-router**, **React Native Paper (Material 3)**, **expo-sqlite** y **zustand**.
Funciona en **Expo Go**, sin necesidad de compilar nada nativo.

## Capturas de referencia

El diseño replica estas capturas (`docs/referencias/`):

| Inicio | Crear rutina | Rutina |
|:---:|:---:|:---:|
| <img src="docs/referencias/1-inicio.jpeg" width="230"> | <img src="docs/referencias/2-crear-rutina.jpeg" width="230"> | <img src="docs/referencias/3-rutina.jpeg" width="230"> |

| Añadir ejercicio | Grupo muscular | Entrenamiento |
|:---:|:---:|:---:|
| <img src="docs/referencias/4-anadir-ejercicio.jpeg" width="230"> | <img src="docs/referencias/5-grupo-muscular.jpeg" width="230"> | <img src="docs/referencias/6-entrenamiento.jpeg" width="230"> |

## Funciones

- **Entreno (inicio)**: plan de entrenamiento con rutinas reordenables por arrastre, último entreno y acceso
  para continuar una sesión en curso. Se incluyen 4 rutinas de ejemplo (Mar, Jue, Vie, Sáb).
- **Rutinas**: crear y editar (nombre, etiqueta de día, color de una paleta o libre), ejercicios con series,
  peso, repeticiones y descanso objetivo; reordenar, sustituir, deshacer al borrar, compartir como texto.
- **Catálogo**: 154 ejercicios de free-exercise-db traducidos al español, por grupo muscular, con favoritos,
  búsqueda, ordenación, filtro por equipamiento y ejercicios personalizados con foto.
- **Sesión de entrenamiento**: carrusel por ejercicio con objetivo, series de hoy e historial reciente,
  registro rápido de peso y repeticiones, temporizador de descanso con notificación y vibración,
  pantalla siempre encendida opcional, notas y resumen final con récords personales.
  La sesión sobrevive a cerrar la app.
- **Estadísticas**: evolución por ejercicio del peso máximo, 1RM estimado (Epley) o volumen, en rangos de
  1 mes, 3 meses, 1 año o todo; vista de tabla y récords personales.
- **Historial**: lista por meses o calendario; detalle de cada entreno con edición y borrado de series.
- **Cuerpo**: peso corporal y medidas (pecho, cintura, cadera, brazo, muslo) con gráfica.
- **Más**: unidades kg/lb, incremento de peso, descanso por defecto, tema claro/oscuro/sistema y
  copia de seguridad en JSON (exportar e importar).

## Cómo ejecutarla en Expo Go

Requisitos: [Node.js](https://nodejs.org/) 20 o superior y la app **Expo Go** (SDK 58) en el móvil
([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) ·
[iOS](https://apps.apple.com/app/expo-go/id982107779)).

```bash
git clone https://github.com/diegoporrasarce/GymTracker.git
cd GymTracker
npm install
npx expo start
```

Escanea el código QR con la cámara (iOS) o desde Expo Go (Android). El móvil y el ordenador deben estar en
la misma red; si no es posible, usa `npx expo start --tunnel`.

Con un emulador de Android abierto también puedes pulsar `a` en la terminal de Expo (o `npm run android`).

> **Nota sobre Expo Go:** las notificaciones locales del fin de descanso funcionan, pero Expo Go muestra
> avisos sobre las notificaciones push (que la app no usa). En una *development build* desaparecen.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm start` | Arranca el servidor de desarrollo |
| `npm run android` / `npm run ios` | Arranca y abre en el emulador |
| `npm run typecheck` | Comprueba tipos (`tsc --noEmit`) |
| `npm run lint` | Linter (`expo lint`) |
| `npm run build:catalog` | Regenera el catálogo y las imágenes desde free-exercise-db |

## Estructura

```
src/
  app/                      Rutas (expo-router): cada archivo es una pantalla
    (tabs)/                 Pestañas: Entreno, Estadísticas, Historial, Cuerpo, Más
    routine/[id]/           Detalle de rutina e historial de la rutina
    routine-editor.tsx      Crear/editar rutina (hoja inferior)
    add-exercises/          Categorías para añadir ejercicios
    exercise-list.tsx       Lista por grupo, favoritos, personalizados o búsqueda
    custom-exercise.tsx     Crear/editar ejercicio personalizado
    workout/                Sesión activa y resumen
    workout-detail/[id].tsx Detalle de un entreno pasado
  components/               Componentes reutilizables (gráfica, iconos SVG, stepper…)
  data/                     Catálogo de ejercicios y dominio (grupos, equipamiento)
  db/                       SQLite: esquema y migraciones, repositorios, datos iniciales
  store/                    Estado global con zustand (ajustes, sesión activa)
  lib/                      Copia de seguridad, notificaciones, compartir rutina
  utils/                    Formato de números, fechas y unidades
  theme.ts                  Tema Material 3 claro/oscuro
assets/exercises/           Imágenes del catálogo (WebP)
scripts/                    Generador del catálogo
docs/                       Plan, decisiones de diseño y capturas de referencia
```

Las decisiones tomadas ante ambigüedades están documentadas en [`docs/PLAN.md`](docs/PLAN.md).

## Créditos

- Datos e imágenes de ejercicios: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) de
  Ollie Jennings, bajo [The Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md)
  (dominio público). Las imágenes se han recortado, desaturado y convertido a WebP, y los nombres traducidos.
- Iconos: [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0).
- Siluetas musculares: SVG propios.

Detalles en [`CREDITS.md`](CREDITS.md).
