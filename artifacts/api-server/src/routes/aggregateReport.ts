import { Router } from "express";
import { db, careLogsTable, clientsTable, workersTable, reportsTable, customTasksTable, adminCredentialsTable } from "@workspace/db";
import { and, eq, gte, lte } from "drizzle-orm";

const router: ReturnType<typeof Router> = Router();

// Admin gate. Accepts either:
//   - x-admin-username: "admin" (matched against admin_credentials), or
//   - x-worker-id: numeric id of an active worker whose role is admin or supervisor.
// Note: this matches the rest of the app's threat model (client-supplied identity),
// not a cryptographic session. Adding session-based auth is a future hardening step.
async function requireAdmin(req: any, res: any): Promise<boolean> {
  const adminUsername = req.header("x-admin-username");
  if (typeof adminUsername === "string" && adminUsername.trim()) {
    const rows = await db
      .select()
      .from(adminCredentialsTable)
      .where(eq(adminCredentialsTable.username, adminUsername.trim().toLowerCase()))
      .limit(1);
    if (rows[0]) return true;
  }

  const rawId = req.header("x-worker-id");
  const workerId = rawId ? Number(rawId) : NaN;
  if (!Number.isInteger(workerId) || workerId <= 0) {
    res.status(401).json({ error: "Tidak disahkan" });
    return false;
  }
  const rows = await db.select().from(workersTable).where(eq(workersTable.id, workerId)).limit(1);
  const w = rows[0];
  if (!w || !w.isActive) {
    res.status(401).json({ error: "Tidak disahkan" });
    return false;
  }
  if (w.role !== "admin" && w.role !== "supervisor") {
    res.status(403).json({ error: "Akses ditolak — hanya pentadbir/penyelia" });
    return false;
  }
  return true;
}

function parseDate(input: unknown, fallback: Date): Date {
  if (typeof input !== "string") return fallback;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return fallback;
  return d;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

router.get("/reports/aggregate", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  const from = startOfDay(parseDate(req.query.from, defaultFrom));
  const to = endOfDay(parseDate(req.query.to, now));

  const [allClients, allWorkers, allCustomTasks] = await Promise.all([
    db.select().from(clientsTable),
    db.select().from(workersTable),
    db.select().from(customTasksTable),
  ]);

  const [logsInRange, reportsInRange] = await Promise.all([
    db.select().from(careLogsTable).where(and(
      gte(careLogsTable.loggedAt, from),
      lte(careLogsTable.loggedAt, to),
    )),
    db.select().from(reportsTable).where(and(
      gte(reportsTable.createdAt, from),
      lte(reportsTable.createdAt, to),
    )),
  ]);

  const workerById = new Map(allWorkers.map(w => [w.id, w]));
  const clientById = new Map(allClients.map(c => [c.id, c]));

  // ===== Clients =====
  const clientsByGender: Record<string, number> = {};
  const clientsByMedication: Record<string, number> = {};
  for (const c of allClients) {
    const g = c.gender || "tidak_dinyatakan";
    clientsByGender[g] = (clientsByGender[g] || 0) + 1;
    const m = c.medicationOption || "tiada";
    clientsByMedication[m] = (clientsByMedication[m] || 0) + 1;
  }

  // ===== Workers =====
  const workersByRole: Record<string, number> = {};
  const workersByGender: Record<string, number> = {};
  for (const w of allWorkers) {
    workersByRole[w.role] = (workersByRole[w.role] || 0) + 1;
    const g = w.gender || "tidak_dinyatakan";
    workersByGender[g] = (workersByGender[g] || 0) + 1;
  }

  // ===== Care logs in range =====
  const logsByStatus: Record<string, number> = { completed: 0, missed: 0, pending: 0 };
  const logsByType: Record<string, number> = {};
  const perWorker = new Map<number, { name: string; completed: number; missed: number; pending: number; total: number }>();
  const perClient = new Map<number, { name: string; completed: number; missed: number; pending: number; total: number }>();
  const dailyMap = new Map<string, { completed: number; missed: number; pending: number; total: number }>();

  for (const l of logsInRange) {
    logsByStatus[l.status] = (logsByStatus[l.status] || 0) + 1;
    logsByType[l.activityType] = (logsByType[l.activityType] || 0) + 1;

    if (l.workerId) {
      const w = workerById.get(l.workerId);
      const entry = perWorker.get(l.workerId) ?? {
        name: w?.name ?? `#${l.workerId}`,
        completed: 0, missed: 0, pending: 0, total: 0,
      };
      entry.total++;
      if (l.status === "completed") entry.completed++;
      else if (l.status === "missed") entry.missed++;
      else if (l.status === "pending") entry.pending++;
      perWorker.set(l.workerId, entry);
    }

    const c = clientById.get(l.clientId);
    const entry = perClient.get(l.clientId) ?? {
      name: c?.name ?? `#${l.clientId}`,
      completed: 0, missed: 0, pending: 0, total: 0,
    };
    entry.total++;
    if (l.status === "completed") entry.completed++;
    else if (l.status === "missed") entry.missed++;
    else if (l.status === "pending") entry.pending++;
    perClient.set(l.clientId, entry);

    const dateKey = new Date(l.loggedAt).toISOString().slice(0, 10);
    const day = dailyMap.get(dateKey) ?? { completed: 0, missed: 0, pending: 0, total: 0 };
    day.total++;
    if (l.status === "completed") day.completed++;
    else if (l.status === "missed") day.missed++;
    else if (l.status === "pending") day.pending++;
    dailyMap.set(dateKey, day);
  }

  // ===== Reports in range =====
  const reportsByStatus: Record<string, number> = { open: 0, resolved: 0 };
  const reportsByType: Record<string, number> = { report: 0, complaint: 0 };
  for (const r of reportsInRange) {
    reportsByStatus[r.status] = (reportsByStatus[r.status] || 0) + 1;
    reportsByType[r.type] = (reportsByType[r.type] || 0) + 1;
  }

  const totalLogs = logsInRange.length;
  const overallCompletionRate = totalLogs > 0
    ? Math.round((logsByStatus.completed / totalLogs) * 100)
    : 0;

  res.json({
    range: { from: from.toISOString(), to: to.toISOString() },
    generatedAt: new Date().toISOString(),
    clients: {
      total: allClients.length,
      active: allClients.filter(c => c.isActive).length,
      inactive: allClients.filter(c => !c.isActive).length,
      byGender: clientsByGender,
      byMedication: clientsByMedication,
    },
    workers: {
      total: allWorkers.length,
      active: allWorkers.filter(w => w.isActive).length,
      inactive: allWorkers.filter(w => !w.isActive).length,
      onlineNow: allWorkers.filter(w => w.isOnline && w.isActive).length,
      byRole: workersByRole,
      byGender: workersByGender,
    },
    careLogs: {
      total: totalLogs,
      byStatus: logsByStatus,
      byType: logsByType,
      overallCompletionRate,
    },
    perWorker: Array.from(perWorker.entries())
      .map(([id, v]) => ({ workerId: id, ...v, completionRate: v.total ? Math.round((v.completed / v.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total),
    perClient: Array.from(perClient.entries())
      .map(([id, v]) => ({ clientId: id, ...v, completionRate: v.total ? Math.round((v.completed / v.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total),
    daily: Array.from(dailyMap.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    reports: {
      total: reportsInRange.length,
      byStatus: reportsByStatus,
      byType: reportsByType,
    },
    customTasks: {
      total: allCustomTasks.length,
      active: allCustomTasks.filter(t => t.isActive).length,
    },
  });
});

export default router;
