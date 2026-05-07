import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, workersTable, clientsTable, careLogsTable, customTasksTable, reportsTable, shiftSettingsTable } from "@workspace/db";
import { eq, and, gte, lt } from "drizzle-orm";
import { ADL_SCHEDULE, MEDICATION_SCHEDULES, A2PI_HOURS } from "../lib/scheduleData";
import { CreateWorkerBody, UpdateWorkerBody } from "@workspace/api-zod";
import { requireAdmin, getAdminContext } from "../lib/adminAuth";

const router = Router();

const DEFAULT_NEW_WORKER_PASSWORD = "1111";

// ── Shift helpers ─────────────────────────────────────────────────────────────

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

async function fetchShiftSettings() {
  const rows = await db.select().from(shiftSettingsTable).limit(1);
  if (rows.length > 0) return rows[0]!;
  const [fresh] = await db.insert(shiftSettingsTable).values({}).returning();
  return fresh!;
}

function detectShiftType(settings: typeof shiftSettingsTable.$inferSelect, nowHHMM: string): string {
  const t = timeToMinutes(nowHHMM);
  const nightStart = timeToMinutes(settings.nightStart);
  const morningStart = timeToMinutes(settings.morningStart);
  const afternoonStart = timeToMinutes(settings.afternoonStart);
  if (t >= nightStart || t < morningStart) return "malam";
  if (t >= morningStart && t < afternoonStart) return "pagi";
  return "petang";
}

function isTimeInShift(taskTime: string, shiftType: string, settings: typeof shiftSettingsTable.$inferSelect): boolean {
  const t = timeToMinutes(taskTime);
  if (shiftType === "pagi") {
    return t >= timeToMinutes(settings.morningStart) && t < timeToMinutes(settings.morningEnd);
  }
  if (shiftType === "petang") {
    return t >= timeToMinutes(settings.afternoonStart) && t < timeToMinutes(settings.afternoonEnd);
  }
  if (shiftType === "malam") {
    const ns = timeToMinutes(settings.nightStart);
    const ne = timeToMinutes(settings.nightEnd);
    return t >= ns || t < ne;
  }
  return true;
}

// Derive a unique username from the worker's email local-part. If a collision
// exists, append a numeric suffix.
async function deriveUniqueUsername(email: string): Promise<string> {
  const base = email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "user";
  let candidate = base;
  let suffix = 1;
  while (true) {
    const existing = await db.select({ id: workersTable.id }).from(workersTable).where(eq(workersTable.username, candidate)).limit(1);
    if (existing.length === 0) return candidate;
    suffix += 1;
    candidate = `${base}${suffix}`;
  }
}

function shapeWorker(w: typeof workersTable.$inferSelect) {
  const { passwordHash: _passwordHash, ...rest } = w;
  return {
    ...rest,
    createdAt: w.createdAt.toISOString(),
    shiftStartedAt: w.shiftStartedAt ? w.shiftStartedAt.toISOString() : null,
  };
}

router.get("/workers", async (req, res) => {
  const ctx = await getAdminContext(req);
  let q = db.select().from(workersTable).$dynamic();
  if (ctx && !ctx.isSuperAdmin && ctx.institutionId != null) {
    q = q.where(eq(workersTable.institutionId, ctx.institutionId));
  }
  const workers = await q.orderBy(workersTable.createdAt);
  res.json(workers.map(shapeWorker));
});

router.post("/workers", async (req, res) => {
  try {
    const ctx = await getAdminContext(req);
    const body = CreateWorkerBody.parse(req.body);
    const username = await deriveUniqueUsername(body.email);
    const passwordHash = await bcrypt.hash(DEFAULT_NEW_WORKER_PASSWORD, 10);
    const [worker] = await db.insert(workersTable).values({
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      gender: body.gender ?? null,
      role: body.role,
      username,
      passwordHash,
      institutionId: ctx && !ctx.isSuperAdmin ? ctx.institutionId : null,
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

// Admin-only: reset a worker's password back to the system default ("1111").
// The worker will be expected to log in and change it via /tukar-katalaluan.
router.post("/workers/:id/reset-password", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [worker] = await db.select().from(workersTable).where(eq(workersTable.id, id));
  if (!worker) { res.status(404).json({ error: "Pekerja tidak dijumpai" }); return; }
  const newHash = await bcrypt.hash(DEFAULT_NEW_WORKER_PASSWORD, 10);
  await db.update(workersTable).set({ passwordHash: newHash }).where(eq(workersTable.id, id));
  res.json({
    success: true,
    workerId: worker.id,
    workerName: worker.name,
    username: worker.username,
    tempPassword: DEFAULT_NEW_WORKER_PASSWORD,
  });
});

router.delete("/workers/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.update(clientsTable).set({ assignedWorkerId: null }).where(eq(clientsTable.assignedWorkerId, id));
  await db.update(clientsTable).set({ assignedNurseId: null }).where(eq(clientsTable.assignedNurseId, id));
  await db.update(careLogsTable).set({ workerId: null }).where(eq(careLogsTable.workerId, id));
  await db.update(customTasksTable).set({ assignedWorkerId: null }).where(eq(customTasksTable.assignedWorkerId, id));
  await db.update(reportsTable).set({ workerId: null }).where(eq(reportsTable.workerId, id));
  await db.delete(workersTable).where(eq(workersTable.id, id));
  res.status(204).send();
});

router.patch("/workers/:id/shift", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const active = !!req.body?.active;

  let shiftType: string | null = null;
  if (active) {
    const settings = await fetchShiftSettings();
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    shiftType = detectShiftType(settings, `${hh}:${mm}`);
  }

  const [worker] = await db.update(workersTable).set({
    isOnline: active,
    shiftStartedAt: active ? new Date() : null,
    shiftType: active ? shiftType : null,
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

// GET /workers/:id/today-tasks
// Returns today's pending schedule entries for the clients visible to this worker.
// Applies the same shift+role+gender visibility rules as /workers/:id/clients.
router.get("/workers/:id/today-tasks", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const workerRow = await db.select().from(workersTable).where(eq(workersTable.id, id)).limit(1);
  if (workerRow.length === 0) { res.status(404).json({ error: "Worker not found" }); return; }
  const worker = workerRow[0];

  // Off-shift workers have no visible clients → no pending tasks.
  if (!worker.isOnline) { res.json([]); return; }

  // Determine visible clients using same rules as /workers/:id/clients.
  const conditions = [eq(clientsTable.isActive, true)];
  if (worker.role === "worker") {
    if (!worker.gender) { res.json([]); return; }
    conditions.push(eq(clientsTable.gender, worker.gender));
  } else if (worker.role !== "nurse") {
    res.json([]);
    return;
  }

  const visibleClients = await db.select().from(clientsTable).where(and(...conditions));
  if (visibleClients.length === 0) { res.json([]); return; }

  // Fetch shift settings for filtering (nurses are excluded from shift filtering).
  const shiftSettings = worker.role === "worker" ? await fetchShiftSettings() : null;
  const workerShiftType = worker.role === "worker" ? (worker.shiftType ?? null) : null;

  // Build today's schedule entries for visible clients (same logic as /dashboard/today-schedule).
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end   = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const visibleIds = visibleClients.map(c => c.id);
  const allLogs = await db.select().from(careLogsTable)
    .where(and(gte(careLogsTable.loggedAt, start), lt(careLogsTable.loggedAt, end)));
  const todayLogs = allLogs.filter(l => visibleIds.includes(l.clientId ?? -1));

  const customTasks = await db.select().from(customTasksTable)
    .where(eq(customTasksTable.isActive, true));

  type Entry = {
    clientId: number;
    clientName: string;
    activityType: string;
    activityLabel: string;
    scheduledTime: string;
    status: string;
    logId: number | null;
  };

  const entries: Entry[] = [];

  function pushEntry(
    client: typeof visibleClients[number],
    activityType: string,
    activityLabel: string,
    scheduledTime: string,
  ) {
    // Filter by shift window for workers (nurses see everything).
    if (workerShiftType && shiftSettings) {
      if (!isTimeInShift(scheduledTime, workerShiftType, shiftSettings)) return;
    }
    const existingLog = todayLogs.find(
      l => l.clientId === client.id && l.activityType === activityType && l.activityLabel === activityLabel
    );
    const status = existingLog?.status ?? "pending";
    if (status !== "pending") return; // only include pending tasks
    entries.push({
      clientId: client.id,
      clientName: client.name,
      activityType,
      activityLabel,
      scheduledTime,
      status,
      logId: existingLog?.id ?? null,
    });
  }

  for (const client of visibleClients) {
    const medSchedule = (client.medicationTimes && client.medicationTimes.length > 0)
      ? client.medicationTimes
      : (MEDICATION_SCHEDULES[client.medicationOption] ?? MEDICATION_SCHEDULES.option1);
    for (const med of medSchedule) {
      pushEntry(client, "medication", med.label, med.time);
    }
    for (const adl of ADL_SCHEDULE) {
      pushEntry(client, "adl", adl.label, adl.time);
    }
    for (const hour of A2PI_HOURS) {
      const timeStr = `${String(hour).padStart(2, "0")}:00`;
      pushEntry(client, "a2pi", `A2PI Pemeriksaan ${timeStr}`, timeStr);
    }
    const myTasks = customTasks.filter(t => t.clientId === client.id);
    for (const t of myTasks) {
      pushEntry(client, "custom", t.label, t.scheduledTime);
    }
  }

  entries.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  res.json(entries);
});

export default router;
