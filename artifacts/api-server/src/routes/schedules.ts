import { Router } from "express";
import { db, clientsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateClientScheduleBody } from "@workspace/api-zod";

const router = Router();

router.get("/clients/:id/schedule", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  res.json({
    clientId: client.id,
    a2piEnabled: true,
    medicationOption: client.medicationOption,
    adlEnabled: true,
    customReminders: [],
  });
});

router.put("/clients/:id/schedule", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = UpdateClientScheduleBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.medicationOption != null) updates.medicationOption = body.medicationOption;
  if (Object.keys(updates).length > 0) {
    await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id));
  }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  res.json({
    clientId: client.id,
    a2piEnabled: body.a2piEnabled ?? true,
    medicationOption: client.medicationOption,
    adlEnabled: body.adlEnabled ?? true,
    customReminders: body.customReminders ?? [],
  });
});

export default router;
