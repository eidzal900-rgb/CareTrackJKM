import { Router } from "express";
import { db, careLogsTable, clientsTable, workersTable } from "@workspace/db";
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

router.get("/dashboard/summary", async (req, res) => {
  const allClients = await db.select().from(clientsTable);
  const allWorkers = await db.select().from(workersTable);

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
    activeWorkers: allWorkers.filter(w => w.isActive).length,
    logsToday: todayLogs.length,
    completedToday,
    pendingToday,
    missedToday,
  });
});

router.get("/dashboard/today-schedule", async (req, res) => {
  const clients = await db.select().from(clientsTable).where(eq(clientsTable.isActive, true));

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
  }> = [];

  for (const client of clients) {
    const medSchedule = MEDICATION_SCHEDULES[client.medicationOption] ?? MEDICATION_SCHEDULES.option1;

    for (const med of medSchedule) {
      const existingLog = todayLogs.find(
        l => l.clientId === client.id && l.activityType === "medication" && l.activityLabel === med.label
      );
      entries.push({
        clientId: client.id,
        clientName: client.name,
        activityType: "medication",
        activityLabel: med.label,
        scheduledTime: med.time,
        status: existingLog?.status ?? "pending",
        logId: existingLog?.id ?? null,
      });
    }

    for (const adl of ADL_SCHEDULE) {
      const existingLog = todayLogs.find(
        l => l.clientId === client.id && l.activityType === "adl" && l.activityLabel === adl.label
      );
      entries.push({
        clientId: client.id,
        clientName: client.name,
        activityType: "adl",
        activityLabel: adl.label,
        scheduledTime: adl.time,
        status: existingLog?.status ?? "pending",
        logId: existingLog?.id ?? null,
      });
    }

    for (const hour of A2PI_HOURS) {
      const timeStr = `${String(hour).padStart(2, "0")}:00`;
      const label = `A2PI Pemeriksaan ${timeStr}`;
      const existingLog = todayLogs.find(
        l => l.clientId === client.id && l.activityType === "a2pi" && l.activityLabel === label
      );
      entries.push({
        clientId: client.id,
        clientName: client.name,
        activityType: "a2pi",
        activityLabel: label,
        scheduledTime: timeStr,
        status: existingLog?.status ?? "pending",
        logId: existingLog?.id ?? null,
      });
    }
  }

  entries.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  res.json(entries);
});

export default router;
