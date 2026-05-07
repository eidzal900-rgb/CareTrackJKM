import { Router } from "express";
import { db, clientsTable, workersTable, careLogsTable, customTasksTable, reportsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateClientBody, UpdateClientBody } from "@workspace/api-zod";

const router = Router();

function shapeClient(c: typeof clientsTable.$inferSelect, workerMap: Map<number, { name: string; role: string }>) {
  return {
    ...c,
    assignedWorkerName: c.assignedWorkerId ? (workerMap.get(c.assignedWorkerId)?.name ?? null) : null,
    assignedNurseName: c.assignedNurseId ? (workerMap.get(c.assignedNurseId)?.name ?? null) : null,
    createdAt: c.createdAt.toISOString(),
  };
}

async function getWorkerMap() {
  const workers = await db.select().from(workersTable);
  return new Map(workers.map(w => [w.id, { name: w.name, role: w.role }]));
}

async function pickWorkerByLoad(role: string, gender: string | null = null): Promise<number | null> {
  const candidates = await db.select().from(workersTable)
    .where(and(eq(workersTable.role, role), eq(workersTable.isActive, true)));
  if (candidates.length === 0) return null;

  const allClients = await db.select().from(clientsTable);
  const counts = new Map<number, number>();
  for (const w of candidates) counts.set(w.id, 0);
  for (const c of allClients) {
    if (role === "nurse" && c.assignedNurseId && counts.has(c.assignedNurseId)) {
      counts.set(c.assignedNurseId, counts.get(c.assignedNurseId)! + 1);
    } else if (role !== "nurse" && c.assignedWorkerId && counts.has(c.assignedWorkerId)) {
      counts.set(c.assignedWorkerId, counts.get(c.assignedWorkerId)! + 1);
    }
  }
  let best = candidates[0].id;
  let lowest = counts.get(best) ?? 0;
  for (const w of candidates) {
    const n = counts.get(w.id) ?? 0;
    if (n < lowest) { lowest = n; best = w.id; }
  }
  return best;
}

router.get("/clients", async (_req, res) => {
  const clients = await db.select().from(clientsTable).orderBy(clientsTable.createdAt);
  const workerMap = await getWorkerMap();
  res.json(clients.map(c => shapeClient(c, workerMap)));
});

router.post("/clients", async (req, res) => {
  const body = CreateClientBody.parse(req.body);
  let assignedWorkerId = body.assignedWorkerId ?? null;
  let assignedNurseId = body.assignedNurseId ?? null;

  if (body.autoAssign) {
    if (!assignedWorkerId) assignedWorkerId = await pickWorkerByLoad("worker");
    if (!assignedNurseId) assignedNurseId = await pickWorkerByLoad("nurse");
  }

  const [client] = await db.insert(clientsTable).values({
    name: body.name,
    icNumber: body.icNumber ?? null,
    dateOfBirth: body.dateOfBirth ?? null,
    gender: body.gender ?? null,
    diagnosis: body.diagnosis ?? null,
    roomNumber: body.roomNumber ?? null,
    assignedWorkerId,
    assignedNurseId,
    medicationOption: body.medicationOption,
    notes: body.notes ?? null,
  }).returning();

  const workerMap = await getWorkerMap();
  res.status(201).json(shapeClient(client, workerMap));
});

router.get("/clients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  const workerMap = await getWorkerMap();
  res.json(shapeClient(client, workerMap));
});

router.patch("/clients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = UpdateClientBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name != null) updates.name = body.name;
  if (body.icNumber !== undefined) updates.icNumber = body.icNumber;
  if (body.dateOfBirth !== undefined) updates.dateOfBirth = body.dateOfBirth;
  if (body.gender !== undefined) updates.gender = body.gender;
  if (body.diagnosis !== undefined) updates.diagnosis = body.diagnosis;
  if (body.roomNumber !== undefined) updates.roomNumber = body.roomNumber;
  if (body.assignedWorkerId !== undefined) updates.assignedWorkerId = body.assignedWorkerId;
  if (body.assignedNurseId !== undefined) updates.assignedNurseId = body.assignedNurseId;
  if (body.medicationOption != null) updates.medicationOption = body.medicationOption;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.isActive != null) updates.isActive = body.isActive;
  const [client] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  const workerMap = await getWorkerMap();
  res.json(shapeClient(client, workerMap));
});

router.delete("/clients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.update(careLogsTable).set({ clientId: null }).where(eq(careLogsTable.clientId, id));
  await db.update(customTasksTable).set({ clientId: null }).where(eq(customTasksTable.clientId, id));
  await db.update(reportsTable).set({ clientId: null }).where(eq(reportsTable.clientId, id));
  await db.delete(clientsTable).where(eq(clientsTable.id, id));
  res.status(204).send();
});

router.post("/clients/:id/auto-assign", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [existing] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  const workerId = await pickWorkerByLoad("worker", existing.gender);
  const nurseId = await pickWorkerByLoad("nurse", existing.gender);

  const [client] = await db.update(clientsTable).set({
    assignedWorkerId: workerId,
    assignedNurseId: nurseId,
  }).where(eq(clientsTable.id, id)).returning();

  const workerMap = await getWorkerMap();
  res.json(shapeClient(client, workerMap));
});

export default router;
