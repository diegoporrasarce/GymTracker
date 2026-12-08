import type { Units } from '@/db/types';

const DAY_MS = 24 * 60 * 60 * 1000;
const LB_PER_KG = 2.20462;

/** Días naturales entre `ts` y hoy (0 = hoy). */
export function daysAgo(ts: number, now = Date.now()): number {
  const a = new Date(ts);
  const b = new Date(now);
  const startA = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const startB = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.max(0, Math.round((startB - startA) / DAY_MS));
}

/** Formato exacto de las capturas: "Hoy", "-5 Días", "-294 D.". */
export function relativeDays(ts: number | null | undefined, now = Date.now()): string {
  if (ts == null) return '';
  const d = daysAgo(ts, now);
  if (d === 0) return 'Hoy';
  if (d >= 100) return `-${d} D.`;
  return `-${d} ${d === 1 ? 'Día' : 'Días'}`;
}

/** Etiqueta corta para la tabla de series: "H", "-7D". */
export function shortDaysAgo(ts: number, now = Date.now()): string {
  const d = daysAgo(ts, now);
  return d === 0 ? 'H' : `-${d}D`;
}

export function epley1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function toDisplayWeight(kg: number, units: Units): number {
  return units === 'lb' ? kg * LB_PER_KG : kg;
}

export function fromDisplayWeight(value: number, units: Units): number {
  return units === 'lb' ? value / LB_PER_KG : value;
}

/** 27.5 → "27.5", 30 → "30", 27.25 → "27.25". */
export function formatNumber(n: number, maxDecimals = 2): string {
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(n * factor) / factor;
  return String(rounded);
}

export function formatWeight(kg: number | null | undefined, units: Units): string {
  if (kg == null) return '';
  return formatNumber(toDisplayWeight(kg, units), units === 'lb' ? 1 : 2);
}

export function formatVolume(kg: number, units: Units): string {
  const v = Math.round(toDisplayWeight(kg, units));
  return `${v.toLocaleString('es-ES')} ${units}`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} h ${m.toString().padStart(2, '0')} min`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

/** Tiempo medio por serie (ejecución) usado en la estimación de duración. */
export const SECONDS_PER_SET = 40;

export function estimateRoutineMinutes(items: { targetSets: number; restSeconds: number }[]): number {
  const seconds = items.reduce((acc, it) => acc + it.targetSets * (SECONDS_PER_SET + it.restSeconds), 0);
  return Math.round(seconds / 60);
}

/** Normaliza para búsquedas sin acentos ni mayúsculas. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}
