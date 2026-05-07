import { Router } from "express";
import { db, shiftSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "../lib/adminAuth";

const router = Router();

async function getSettings() {
  const rows = await db.select().from(shiftSettingsTable).limit(1);
  if (rows.length === 0) {
    const [fresh] = await db.insert(shiftSettingsTable).values({}).returning();
    return fresh!;
  }
  return rows[0]!;
}

router.get("/shift-settings", async (_req, res) => {
  res.json(await getSettings());
});

router.put("/shift-settings", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const settings = await getSettings();
  const { morningStart, morningEnd, afternoonStart, afternoonEnd, nightStart, nightEnd } = req.body ?? {};
  const [updated] = await db.update(shiftSettingsTable)
    .set({
      ...(morningStart != null && { morningStart }),
      ...(morningEnd != null && { morningEnd }),
      ...(afternoonStart != null && { afternoonStart }),
      ...(afternoonEnd != null && { afternoonEnd }),
      ...(nightStart != null && { nightStart }),
      ...(nightEnd != null && { nightEnd }),
      updatedAt: new Date(),
    })
    .where(eq(shiftSettingsTable.id, settings.id))
    .returning();
  res.json(updated ?? settings);
});

export { getSettings as getShiftSettings };
export default router;
