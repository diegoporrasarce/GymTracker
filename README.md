# GymTracker

**English** · [Español](README.es.md)

Mobile app to log gym workouts: routines per day, an exercise catalogue with images, workout sessions with a
rest timer, history, statistics and body measurements. Everything works offline and data is stored only on the
device (SQLite).

Built with **Expo SDK 58**, **expo-router**, **React Native Paper (Material 3)**, **expo-sqlite**, **zustand**
and **TypeScript**. Runs in **Expo Go**, no native build required.

## Screenshots

<p align="center">
  <img src="docs/screenshots/inicio.png" width="260" alt="inicio">
  <img src="docs/screenshots/rutina.png" width="260" alt="rutina">
</p>

## Features

- **Workout (home)**: training plan with drag-to-reorder routines, last workout and a shortcut to resume a
  session in progress. Ships with 4 sample routines.
- **Routines**: create and edit (name, day label, colour from a palette or custom), exercises with target sets,
  weight, reps and rest; reorder, replace, undo on delete, share as text.
- **Catalogue**: 154 exercises from free-exercise-db translated into Spanish, grouped by muscle, with favourites,
  search, sorting, equipment filters and custom exercises with photo.
- **Workout session**: per-exercise carousel with target, today's sets and recent history, quick weight/reps
  logging, rest timer with notification and vibration, optional keep-awake, notes and a final summary with
  personal records. The session survives closing the app.
- **Statistics**: per-exercise progress of max weight, estimated 1RM (Epley) or volume over 1 month, 3 months,
  1 year or all time; table view and personal records.
- **History**: monthly list or calendar; workout detail with editing and deletion of sets.
- **Body**: body weight and measurements (chest, waist, hips, arm, thigh) with a chart.
- **More**: kg/lb units, weight increment, default rest, light/dark/system theme and JSON backup (export/import).

## Technical highlights

- **Typed repositories over `expo-sqlite`** with versioned migrations (`PRAGMA user_version`), no ORM.
- **Global state with zustand** for settings and the active session, persisted so a workout is never lost.
- **Exercise catalogue build script** (`scripts/build-exercise-catalog.ts`) that downloads free-exercise-db,
  crops, desaturates and converts the images to WebP with `sharp`.
- **Hand-drawn SVG muscle icons** and a custom trend chart.
- ESLint + Prettier, strict TypeScript, conventional commits.

## Running it in Expo Go

Requirements: [Node.js](https://nodejs.org/) 20+ and the **Expo Go** app (SDK 58) on your phone
([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) ·
[iOS](https://apps.apple.com/app/expo-go/id982107779)).

```bash
git clone https://github.com/diegoporrasarce/GymTracker.git
cd GymTracker
npm install
npx expo start
```

Scan the QR code with the camera (iOS) or from Expo Go (Android). Phone and computer must be on the same
network; otherwise use `npx expo start --tunnel`. With an Android emulator open you can press `a` (or run
`npm run android`).

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm run android` / `npm run ios` | Start and open in the emulator |
| `npm run typecheck` | Type check (`tsc --noEmit`) |
| `npm run lint` | Lint (`expo lint`) |
| `npm run build:catalog` | Rebuild the catalogue and images from free-exercise-db |

## Project structure

```
src/
  app/                      Routes (expo-router): one file per screen
    (tabs)/                 Tabs: Workout, Stats, History, Body, More
    routine/[id]/           Routine detail and routine history
    routine-editor.tsx      Create/edit routine (bottom sheet)
    add-exercises/          Categories to add exercises
    exercise-list.tsx       List by muscle group, favourites, custom or search
    custom-exercise.tsx     Create/edit a custom exercise
    workout/                Active session and summary
    workout-detail/[id].tsx Past workout detail
  components/               Reusable components (chart, SVG icons, stepper…)
  data/                     Exercise catalogue and domain (muscle groups, equipment)
  db/                       SQLite: schema and migrations, repositories, seed data
  store/                    Global state with zustand (settings, active session)
  lib/                      Backup, notifications, routine sharing
  utils/                    Number, date and unit formatting
  theme.ts                  Material 3 light/dark theme
assets/exercises/           Catalogue images (WebP)
scripts/                    Catalogue generator
docs/                       Plan and design decisions
```

Design decisions are documented (in Spanish) in [`docs/PLAN.md`](docs/PLAN.md).

## Credits

- Exercise data and images: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by Ollie Jennings,
  under [The Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md) (public domain).
  Images were cropped, desaturated and converted to WebP, and names translated.
- Icons: [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0).
- Muscle silhouettes: original SVGs.

More in [`CREDITS.md`](CREDITS.md).
