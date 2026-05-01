import { Router } from "express";
import { listAlerts, dismissAlert, clearAllAlerts } from "../lib/alerts";
import { db, workersTable, clientsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

router.get("/alerts", async (req, res) => {
  const workerIdRaw = req.query.workerId;
  const workerId = workerIdRaw ? parseInt(String(workerIdRaw)) : undefined;
  const validWorkerId = workerId != null && !Number.isNaN(workerId) ? workerId : undefined;

  // No workerId → admin/diagnostic view, return everything.
  if (validWorkerId == null) {
    res.json(listAlerts());
    return;
  }

  const workerRow = await db.select().from(workersTable).where(eq(workersTable.id, validWorkerId)).limit(1);
  if (workerRow.length === 0) { res.json([]); return; }
  const worker = workerRow[0];

  // Off-shift staff receive no task alerts (announcements use a separate channel).
  if (!worker.isOnline) { res.json([]); return; }

  // Compute the set of clients visible to this worker (matches /workers/:id/clients rules).
  const conditions = [eq(clientsTable.isActive, true)];
  if (worker.role === "worker") {
    if (!worker.gender) { res.json([]); return; }
    conditions.push(eq(clientsTable.gender, worker.gender));
  } else if (worker.role !== "nurse") {
    res.json([]);
    return;
  }
  const visible = await db.select({ id: clientsTable.id }).from(clientsTable).where(and(...conditions));
  const visibleIds = new Set(visible.map(c => c.id));

  // Show alerts whose client is visible to this worker, plus alerts with no client (e.g. global).
  res.json(listAlerts().filter(a => a.clientId == null || visibleIds.has(a.clientId)));
});

router.post("/alerts/:id/dismiss", (req, res) => {
  const ok = dismissAlert(req.params.id);
  if (!ok) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ ok: true });
});

router.post("/alerts/clear", (_req, res) => {
  clearAllAlerts();
  res.json({ ok: true });
});

export default router;
