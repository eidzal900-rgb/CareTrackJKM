import { Router } from "express";
import { db, careLogsTable, clientsTable, workersTable } from "@workspace/db";
import { eq, and, gte, lt, desc } from "drizzle-orm";
import { CreateCareLogBody } from "@workspace/api-zod";

const router = Router();

router.get("/clients/:id/logs", async (req, res) => {
  const clientId = parseInt(req.params.id);
  if (isNaN(clientId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const dateStr = req.query.date as string | undefined;

  let conditions = [eq(careLogsTable.clientId, clientId)];
  if (dateStr) {
    const start = new Date(dateStr);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    conditions.push(gte(careLogsTable.loggedAt, start));
    conditions.push(lt(careLogsTable.loggedAt, end));
  }

  const logs = await db.select().from(careLogsTable)
    .where(and(...conditions))
    .orderBy(desc(careLogsTable.loggedAt));

  res.json(logs.map(l => ({
    ...l,
    loggedAt: l.loggedAt.toISOString(),
    createdAt: l.createdAt.toISOString(),
  })));
});

router.post("/clients/:id/logs", async (req, res) => {
  const clientId = parseInt(req.params.id);
  if (isNaN(clientId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = CreateCareLogBody.parse(req.body);
  const [log] = await db.insert(careLogsTable).values({
    clientId,
    workerId: body.workerId ?? null,
    activityType: body.activityType,
    activityLabel: body.activityLabel,
    status: body.status,
    notes: body.notes ?? null,
    loggedAt: body.loggedAt ? new Date(body.loggedAt) : new Date(),
  }).returning();
  res.status(201).json({
    ...log,
    loggedAt: log.loggedAt.toISOString(),
    createdAt: log.createdAt.toISOString(),
  });
});

router.get("/logs", async (req, res) => {
  const dateStr = req.query.date as string | undefined;
  const workerIdStr = req.query.workerId as string | undefined;

  const conditions = [];
  if (dateStr) {
    const start = new Date(dateStr);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    conditions.push(gte(careLogsTable.loggedAt, start));
    conditions.push(lt(careLogsTable.loggedAt, end));
  }
  if (workerIdStr) {
    const wid = parseInt(workerIdStr);
    if (!isNaN(wid)) conditions.push(eq(careLogsTable.workerId, wid));
  }

  const logs = conditions.length > 0
    ? await db.select().from(careLogsTable).where(and(...conditions)).orderBy(desc(careLogsTable.loggedAt))
    : await db.select().from(careLogsTable).orderBy(desc(careLogsTable.loggedAt));

  const clients = await db.select().from(clientsTable);
  const workers = await db.select().from(workersTable);
  const clientMap = new Map(clients.map(c => [c.id, c.name]));
  const workerMap = new Map(workers.map(w => [w.id, w.name]));

  res.json(logs.map(l => ({
    ...l,
    clientName: clientMap.get(l.clientId) ?? "Unknown",
    workerName: l.workerId ? (workerMap.get(l.workerId) ?? null) : null,
    loggedAt: l.loggedAt.toISOString(),
    createdAt: l.createdAt.toISOString(),
  })));
});

export default router;
