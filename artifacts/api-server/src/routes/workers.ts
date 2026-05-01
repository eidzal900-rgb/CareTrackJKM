import { Router } from "express";
import { db, workersTable, clientsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateWorkerBody, UpdateWorkerBody } from "@workspace/api-zod";

const router = Router();

function shapeWorker(w: typeof workersTable.$inferSelect) {
  return {
    ...w,
    createdAt: w.createdAt.toISOString(),
    shiftStartedAt: w.shiftStartedAt ? w.shiftStartedAt.toISOString() : null,
  };
}

router.get("/workers", async (_req, res) => {
  const workers = await db.select().from(workersTable).orderBy(workersTable.createdAt);
  res.json(workers.map(shapeWorker));
});

router.post("/workers", async (req, res) => {
  try {
    const body = CreateWorkerBody.parse(req.body);
    const [worker] = await db.insert(workersTable).values({
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      gender: body.gender ?? null,
      role: body.role,
    }).returning();
    res.status(201).json(shapeWorker(worker));
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? "Gagal tambah pekerja" });
  }
});

router.get("/workers/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [worker] = await db.select().from(workersTable).where(eq(workersTable.id, id));
  if (!worker) { res.status(404).json({ error: "Not found" }); return; }
  res.json(shapeWorker(worker));
});

router.patch("/workers/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const body = UpdateWorkerBody.parse(req.body);
    const updates: Record<string, unknown> = {};
    if (body.name != null) updates.name = body.name;
    if (body.email != null) updates.email = body.email;
    if (body.phone !== undefined) updates.phone = body.phone;
    if (body.gender !== undefined) updates.gender = body.gender;
    if (body.role != null) updates.role = body.role;
    if (body.isActive != null) updates.isActive = body.isActive;
    const [worker] = await db.update(workersTable).set(updates).where(eq(workersTable.id, id)).returning();
    if (!worker) { res.status(404).json({ error: "Not found" }); return; }
    res.json(shapeWorker(worker));
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? "Gagal kemaskini pekerja" });
  }
});

router.delete("/workers/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(workersTable).where(eq(workersTable.id, id));
  res.status(204).send();
});

router.patch("/workers/:id/shift", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const active = !!req.body?.active;
  const [worker] = await db.update(workersTable).set({
    isOnline: active,
    shiftStartedAt: active ? new Date() : null,
  }).where(eq(workersTable.id, id)).returning();
  if (!worker) { res.status(404).json({ error: "Not found" }); return; }
  res.json({
    ...worker,
    createdAt: worker.createdAt.toISOString(),
    shiftStartedAt: worker.shiftStartedAt ? worker.shiftStartedAt.toISOString() : null,
  });
});

router.get("/workers/:id/clients", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const workerRow = await db.select().from(workersTable).where(eq(workersTable.id, id)).limit(1);
  if (workerRow.length === 0) { res.status(404).json({ error: "Worker not found" }); return; }
  const worker = workerRow[0];

  // Visibility rules:
  //  - Off-shift staff see no clients (their care list is cleared on shift end).
  //  - Workers (role=worker) see active clients matching their gender.
  //  - Nurses (role=nurse) see all active clients regardless of gender.
  //  - Other roles (e.g. supervisor) use admin pages, not this list.
  if (!worker.isOnline) { res.json([]); return; }

  const conditions = [eq(clientsTable.isActive, true)];
  if (worker.role === "worker") {
    if (!worker.gender) { res.json([]); return; }
    conditions.push(eq(clientsTable.gender, worker.gender));
  } else if (worker.role !== "nurse") {
    res.json([]);
    return;
  }

  const clients = await db.select().from(clientsTable).where(and(...conditions));
  const workers = await db.select().from(workersTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  res.json(clients.map(c => ({
    ...c,
    assignedWorkerName: c.assignedWorkerId ? (workerMap.get(c.assignedWorkerId) ?? null) : null,
    assignedNurseName: c.assignedNurseId ? (workerMap.get(c.assignedNurseId) ?? null) : null,
    createdAt: c.createdAt.toISOString(),
  })));
});

export default router;
