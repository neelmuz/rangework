import { db } from './db';
import { checkInSchema, type CheckIn } from './schemas';

/** Saves a check-in. There is one per day: a second one on the same date replaces the first. */
export async function saveCheckIn(row: Omit<CheckIn, 'id'>): Promise<CheckIn> {
  const checkIn = checkInSchema.parse({ ...row, id: `checkin-${row.date}` });
  await db.transaction('rw', db.checkIns, async () => {
    await db.checkIns.where('date').equals(checkIn.date).delete();
    await db.checkIns.put(checkIn);
  });
  return checkIn;
}
