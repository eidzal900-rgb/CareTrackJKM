import { Router } from "express";
import { db, careLogsTable, clientsTable, workersTable, customTasksTable } from "@workspace/db";
import { eq, gte, lt, and } from "drizzle-orm";

const ADL_SCHEDULE = [
  { time: "06:30", label: "Mandi + Solat Subuh", type: "adl" },
  { time: "07:30", label: "Sarapan", type: "adl" },
  { time: "08:00", label: "Senaman", type: "adl" },
  { time: "09:00", label: "Aktiviti", type: "adl" },
  { time: "12:00", label: "Makan Tengah Hari", type: "adl" },
  { time: "14:00", label: "Solat Zohor", type: "adl" },
  { time: "14:30", label: "Rehat", type: "adl" },
  { time: "17:00", label: "Solat Asar", type: "adl" },
  { time: "18:00", label: "Riadah", type: "adl" },
  { time: "19:00", label: "Makan Malam + Ibadah", type: "adl" },
  { time: "21:00", label: "Tidur", type: "adl" },
];

const MEDICATION_SCHEDULES: Record<string, { time: string; label: string }[]> = {
  option1: [{ time: "08:00", label: "Ubat Pagi" }],
  option2: [{ time: "08:00", label: "Ubat Pagi" }, { time: "20:00", label: "Ubat Malam" }],
  option3: [{ time: "07:00", label: "Ubat Pagi" }, { time: "15:00", label: "Ubat Petang" }, { time: "23:00", label: "Ubat Malam" }],
};

const A2PI_HOURS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

const router = Router();

router.get("/dashboard/summary", async (_req, res) => {
  const allClients = await db.select().from(clientsTable);
  const allWorkers = await db.select().from(workersTable);
  const onlineWorkers = allWorkers.filter(w => w.isActive && w.isOnline);

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const todayLogs = await db.select().from(careLogsTable)
    .where(and(gte(careLogsTable.loggedAt, start), lt(careLogsTable.loggedAt, end)));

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

router.get("/dashboard/today-schedule", async (_req, res) => {
  const clients = await db.select().from(clientsTable).where(eq(clientsTable.isActive, true));
  const workers = await db.select().from(workersTable);
  const customTasks = await db.select().from(customTasksTable).where(eq(customTasksTable.isActive, true));
  const workerMap = new Map(workers.map(w => [w.id, w.name]));

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const todayLogs = await db.select().from(careLogsTable)
    .where(and(gte(careLogsTable.loggedAt, start), lt(careLogsTable.loggedAt, end)));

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
    assignedWorkerId: number | null,
  ) {
    const existingLog = todayLogs.find(
      l => l.clientId === client.id && l.activityType === activityType && l.activityLabel === activityLabel
    );
    entries.push({
      clientId: client.id,
      clientName: client.name,
      activityType,
      activityLabel,
      scheduledTime,
      status: existingLog?.status ?? "pending",
      logId: existingLog?.id ?? null,
      assignedWorkerId,
      assignedWorkerName: assignedWorkerId ? (workerMap.get(assignedWorkerId) ?? null) : null,
    });
  }

  for (const client of clients) {
    // Medication → nurse (fallback to worker)
    const medAssignee = client.assignedNurseId ?? client.assignedWorkerId ?? null;
    const medSchedule = MEDICATION_SCHEDULES[client.medicationOption] ?? MEDICATION_SCHEDULES.option1;
    for (const med of medSchedule) {
      pushEntry(client, "medication", med.label, med.time, medAssignee);
    }

    // ADL → worker (fallback to nurse)
    const adlAssignee = client.assignedWorkerId ?? client.assignedNurseId ?? null;
    for (const adl of ADL_SCHEDULE) {
      pushEntry(client, "adl", adl.label, adl.time, adlAssignee);
    }

    // A2PI → worker (fallback to nurse)
    for (const hour of A2PI_HOURS) {
      const timeStr = `${String(hour).padStart(2, "0")}:00`;
      const label = `A2PI Pemeriksaan ${timeStr}`;
      pushEntry(client, "a2pi", label, timeStr, adlAssignee);
    }

    // Custom tasks
    const myTasks = customTasks.filter(t => t.clientId === client.id);
    for (const t of myTasks) {
      const fallback = t.taskType === "medication"
        ? (client.assignedNurseId ?? client.assignedWorkerId ?? null)
        : (client.assignedWorkerId ?? client.assignedNurseId ?? null);
      const assignee = t.assignedWorkerId ?? fallback;
      pushEntry(client, "custom", t.label, t.scheduledTime, assignee);
    }
  }

  entries.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  res.json(entries);
});

export default router;
