import { Router } from "express";
import { db, customTasksTable, workersTable, clientsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateCustomTaskBody, UpdateCustomTaskBody } from "@workspace/api-zod";

const router = Router();

async function shapeTask(t: typeof customTasksTable.$inferSelect) {
  const workers = await db.select().from(workersTable);
  const clients = await db.select().from(clientsTable);
  const workerName = t.assignedWorkerId ? (workers.find(w => w.id === t.assignedWorkerId)?.name ?? null) : null;
  const clientName = clients.find(c => c.id === t.clientId)?.name ?? null;
  return {
    ...t,
    assignedWorkerName: workerName,
    clientName,
    createdAt: t.createdAt.toISOString(),
  };
}

router.get("/clients/:id/custom-tasks", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const tasks = await db.select().from(customTasksTable)
    .where(eq(customTasksTable.clientId, id))
    .orderBy(customTasksTable.scheduledTime);
  const shaped = await Promise.all(tasks.map(shapeTask));
  res.json(shaped);
});

router.post("/clients/:id/custom-tasks", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = CreateCustomTaskBody.parse(req.body);
  const [task] = await db.insert(customTasksTable).values({
    clientId: id,
    label: body.label,
    scheduledTime: body.scheduledTime,
    taskType: body.taskType ?? "custom",
    assignedWorkerId: body.assignedWorkerId ?? null,
  }).returning();
  res.status(201).json(await shapeTask(task));
});

router.patch("/custom-tasks/:taskId", async (req, res) => {
  const id = parseInt(req.params.taskId);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = UpdateCustomTaskBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.label != null) updates.label = body.label;
  if (body.scheduledTime != null) updates.scheduledTime = body.scheduledTime;
  if (body.taskType != null) updates.taskType = body.taskType;
  if (body.assignedWorkerId !== undefined) updates.assignedWorkerId = body.assignedWorkerId;
  if (body.isActive != null) updates.isActive = body.isActive;
  const [task] = await db.update(customTasksTable).set(updates).where(eq(customTasksTable.id, id)).returning();
  if (!task) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await shapeTask(task));
});

router.delete("/custom-tasks/:taskId", async (req, res) => {
  const id = parseInt(req.params.taskId);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(customTasksTable).where(eq(customTasksTable.id, id));
  res.status(204).send();
});

export default router;
