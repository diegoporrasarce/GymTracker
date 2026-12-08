import { getDb, invalidate } from '../client';
import type { BodyMeasurement } from '../types';

type Row = {
  id: number;
  date: number;
  body_weight: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  arm: number | null;
  thigh: number | null;
};

const map = (r: Row): BodyMeasurement => ({
  id: r.id,
  date: r.date,
  bodyWeight: r.body_weight,
  chest: r.chest,
  waist: r.waist,
  hips: r.hips,
  arm: r.arm,
  thigh: r.thigh,
});

export async function listMeasurements(): Promise<BodyMeasurement[]> {
  const rows = await getDb().getAllAsync<Row>('SELECT * FROM body_measurements ORDER BY date DESC, id DESC');
  return rows.map(map);
}

export type MeasurementInput = Omit<BodyMeasurement, 'id'>;

export async function saveMeasurement(input: MeasurementInput, id?: number): Promise<void> {
  const params = [input.date, input.bodyWeight, input.chest, input.waist, input.hips, input.arm, input.thigh];
  if (id) {
    await getDb().runAsync(
      `UPDATE body_measurements SET date = ?, body_weight = ?, chest = ?, waist = ?, hips = ?, arm = ?, thigh = ? WHERE id = ?`,
      [...params, id],
    );
  } else {
    await getDb().runAsync(
      `INSERT INTO body_measurements (date, body_weight, chest, waist, hips, arm, thigh) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params,
    );
  }
  invalidate();
}

export async function deleteMeasurement(id: number): Promise<void> {
  await getDb().runAsync('DELETE FROM body_measurements WHERE id = ?', id);
  invalidate();
}
