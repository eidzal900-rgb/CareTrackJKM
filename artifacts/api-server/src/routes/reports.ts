import { Router } from "express";
import { db, reportsTable, workersTable, clientsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { CreateReportBody, UpdateReportBody } from "@workspace/api-zod";

const router = Router();

function shape(r: typeof reportsTable.$inferSelect, workerMap: Map<number, string>, clientMap: Map<number, string>) {
  return {
    ...r,
    workerName: r.workerId ? (workerMap.get(r.workerId) ?? null) : null,
    clientName: r.clientId ? (clientMap.get(r.clientId) ?? null) : null,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/reports", async (req, res) => {
  const workerId = req.query.workerId ? parseInt(req.query.workerId as string) : null;
  const status = req.query.status ? String(req.query.status) : null;

  const conditions = [];
  if (workerId && !isNaN(workerId)) conditions.push(eq(reportsTable.workerId, workerId));
  if (status) conditions.push(eq(reportsTable.status, status));

  const reports = conditions.length > 0
    ? await db.select().from(reportsTable).where(and(...conditions)).orderBy(desc(reportsTable.createdAt))
    : await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt));

  const workers = await db.select().from(workersTable);
  const clients = await db.select().from(clientsTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  const clientMap = new Map(clients.map(c => [c.id, c.name]));

  res.json(reports.map(r => shape(r, workerMap, clientMap)));
});

router.post("/reports", async (req, res) => {
  const body = CreateReportBody.parse(req.body);
  const [report] = await db.insert(reportsTable).values({
    workerId: body.workerId ?? null,
    clientId: body.clientId ?? null,
    type: body.type,
    title: body.title,
    description: body.description,
  }).returning();

  const workers = await db.select().from(workersTable);
  const clients = await db.select().from(clientsTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  const clientMap = new Map(clients.map(c => [c.id, c.name]));
  res.status(201).json(shape(report, workerMap, clientMap));
});

router.patch("/reports/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = UpdateReportBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.type != null) updates.type = body.type;
  if (body.title != null) updates.title = body.title;
  if (body.description != null) updates.description = body.description;
  if (body.clientId !== undefined) updates.clientId = body.clientId;
  if (body.status != null) updates.status = body.status;
  if (body.adminResponse !== undefined) updates.adminResponse = body.adminResponse;
  const [report] = await db.update(reportsTable).set(updates).where(eq(reportsTable.id, id)).returning();
  if (!report) { res.status(404).json({ error: "Not found" }); return; }

  const workers = await db.select().from(workersTable);
  const clients = await db.select().from(clientsTable);
  const workerMap = new Map(workers.map(w => [w.id, w.name]));
  const clientMap = new Map(clients.map(c => [c.id, c.name]));
  res.json(shape(report, workerMap, clientMap));
});

router.delete("/reports/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(reportsTable).where(eq(reportsTable.id, id));
  res.status(204).send();
});

export default router;
