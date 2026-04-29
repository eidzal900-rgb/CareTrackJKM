import { Router } from "express";
import {
  db,
  careLogsTable,
  clientsTable,
  workersTable,
  customTasksTable
} from "@workspace/db";

import { eq, gte, lt, and } from "drizzle-orm";
import { ADL_SCHEDULE, MEDICATION_SCHEDULES, A2PI_HOURS } from "../lib/scheduleData";

const router = Router();

// =========================
// UTIL: TIME SORT
// =========================
function timeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// =========================
// DASHBOARD SUMMARY
// =========================
router.get("/dashboard/summary", async (_req, res) => {
  const [allClients, allWorkers] = await Promise.all([
    db.select().from(clientsTable),
    db.select().from(workersTable),
  ]);

  const onlineWorkers = allWorkers.filter(w => w.isActive && w.isOnline);

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const todayLogs = await db
    .select()
    .from(careLogsTable)
    .where(
      and(
        gte(careLogsTable.loggedAt, start),
        lt(careLogsTable.loggedAt, end)
      )
    );

  const completedToday = todayLogs.filter(l => l.status === "completed").length;
  const missedToday = todayLogs.filter(l => l.status === "missed").length;
  const pendingToday = todayLogs.filter(l => l.status === "pending").length;

  res.json({
    totalClients: allClients.length,
    activeClients: allClients.filter(c => c.isActive).length,
    totalWorkers: allWorkers.length,
    activeWorkers: onlineWorkers.length,
    totalActiveWorkers: allWorkers.filter(w => w.isActive).length,
    logsToday: todayLogs.length,
    completedToday,
    pendingToday,
    missedToday,
  });
});


// =========================
// TODAY SCHEDULE
// =========================
router.get("/dashboard/today-schedule", async (_req, res) => {
  const [clients, workers, customTasks, todayLogs] = await Promise.all([
    db.select().from(clientsTable).where(eq(clientsTable.isActive, true)),
    db.select().from(workersTable),
    db.select().from(customTasksTable).where(eq(customTasksTable.isActive, true)),
    (async () => {
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

      return db
        .select()
        .from(careLogsTable)
        .where(
          and(
            gte(careLogsTable.loggedAt, start),
            lt(careLogsTable.loggedAt, end)
          )
        );
    })(),
  ]);

  // =========================
  // MAP OPTIMIZATION
  // =========================
  const workerMap = new Map(workers.map(w => [w.id, w.name]));

  const logMap = new Map(
    todayLogs.map(l => [
      `${l.clientId}-${l.activityType}-${l.activityLabel}`,
      l,
    ])
  );

  const customTaskMap = new Map<number, typeof customTasks>();

  for (const task of customTasks) {
    if (!customTaskMap.has(task.clientId)) {
      customTaskMap.set(task.clientId, []);
    }
    customTaskMap.get(task.clientId)!.push(task);
  }

  // =========================
  // BUILD ENTRIES
  // =========================
  const entries: Array<{
    clientId: number;
    clientName: string;
    activityType: string;
    activityLabel: string;
    scheduledTime: string;
    status: string;
    logId: number | null;
    assignedWorkerId: number | null;
    assignedWorkerName: string | null;
  }> = [];

  function pushEntry(
    client: typeof clients[number],
    activityType: string,
    activityLabel: string,
    scheduledTime: string,
    assignedWorkerId: number | null
  ) {
    const key = `${client.id}-${activityType}-${activityLabel}`;
    const existingLog = logMap.get(key);

    entries.push({
      clientId: client.id,
      clientName: client.name,
      activityType,
      activityLabel,
      scheduledTime,
      status: existingLog?.status ?? "pending",
      logId: existingLog?.id ?? null,
      assignedWorkerId,
      assignedWorkerName: assignedWorkerId
        ? workerMap.get(assignedWorkerId) ?? null
        : null,
    });
  }

  for (const client of clients) {
    // ================= MEDICATION =================
    const medAssignee =
      client.assignedNurseId ?? client.assignedWorkerId ?? null;

    const medSchedule =
      MEDICATION_SCHEDULES[client.medicationOption] ??
      MEDICATION_SCHEDULES.option1;

    for (const med of medSchedule) {
      pushEntry(client, "medication", med.label, med.time, medAssignee);
    }

    // ================= ADL =================
    const adlAssignee =
      client.assignedWorkerId ?? client.assignedNurseId ?? null;

    for (const adl of ADL_SCHEDULE) {
      pushEntry(client, "adl", adl.label, adl.time, adlAssignee);
    }

    // ================= A2PI =================
    for (const hour of A2PI_HOURS) {
      const timeStr = `${String(hour).padStart(2, "0")}:00`;

      pushEntry(
        client,
        "a2pi",
        `A2PI Pemeriksaan ${timeStr}`,
        timeStr,
        adlAssignee
      );
    }

    // ================= CUSTOM TASK (OPTIMIZED) =================
    const myTasks = customTaskMap.get(client.id) ?? [];

    for (const t of myTasks) {
      const fallback =
        t.taskType === "medication"
          ? client.assignedNurseId ?? client.assignedWorkerId ?? null
          : client.assignedWorkerId ?? client.assignedNurseId ?? null;

      const assignee = t.assignedWorkerId ?? fallback;

      pushEntry(client, "custom", t.label, t.scheduledTime, assignee);
    }
  }

  // =========================
  // SORT TIME SAFE
  // =========================
  entries.sort((a, b) => {
    return timeToMinutes(a.scheduledTime) - timeToMinutes(b.scheduledTime);
  });

  res.json(entries);
});

export default router;