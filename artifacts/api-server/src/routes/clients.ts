import { Router } from "express";
import { db, clientsTable, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateClientBody, UpdateClientBody } from "@workspace/api-zod";

const router = Router();

router.get("/clients", async (req, res) => {
  const clients = await db.select().from(clientsTable).orderBy(clientsTable.createdAt);
  const workers = await db.select().from(workersTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  res.json(clients.map(c => ({
    ...c,
    assignedWorkerName: c.assignedWorkerId ? (workerMap.get(c.assignedWorkerId) ?? null) : null,
    createdAt: c.createdAt.toISOString(),
  })));
});

router.post("/clients", async (req, res) => {
  const body = CreateClientBody.parse(req.body);
  const [client] = await db.insert(clientsTable).values({
    name: body.name,
    icNumber: body.icNumber ?? null,
    dateOfBirth: body.dateOfBirth ?? null,
    gender: body.gender ?? null,
    diagnosis: body.diagnosis ?? null,
    roomNumber: body.roomNumber ?? null,
    assignedWorkerId: body.assignedWorkerId ?? null,
    medicationOption: body.medicationOption,
    notes: body.notes ?? null,
  }).returning();

  const workers = await db.select().from(workersTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  res.status(201).json({
    ...client,
    assignedWorkerName: client.assignedWorkerId ? (workerMap.get(client.assignedWorkerId) ?? null) : null,
    createdAt: client.createdAt.toISOString(),
  });
});

router.get("/clients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  const workers = await db.select().from(workersTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  res.json({
    ...client,
    assignedWorkerName: client.assignedWorkerId ? (workerMap.get(client.assignedWorkerId) ?? null) : null,
    createdAt: client.createdAt.toISOString(),
  });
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
  if (body.medicationOption != null) updates.medicationOption = body.medicationOption;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.isActive != null) updates.isActive = body.isActive;
  const [client] = await db.update(clientsTable).set(updates).where(eq(clientsTable.id, id)).returning();
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  const workers = await db.select().from(workersTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  res.json({
    ...client,
    assignedWorkerName: client.assignedWorkerId ? (workerMap.get(client.assignedWorkerId) ?? null) : null,
    createdAt: client.createdAt.toISOString(),
  });
});

router.delete("/clients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(clientsTable).where(eq(clientsTable.id, id));
  res.status(204).send();
});

export default router;
