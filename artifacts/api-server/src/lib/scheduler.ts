import { db, clientsTable, customTasksTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ADL_SCHEDULE, MEDICATION_SCHEDULES, A2PI_HOURS } from "./scheduleData";
import { addAlert } from "./alerts";
import { ringBuzzer } from "./deviceState";
import { logger } from "./logger";

const firedKeys = new Set<string>();
let lastPrunedDay = "";
let tickInFlight = false;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function currentHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function pruneFiredKeys(today: string) {
  if (lastPrunedDay === today) return;
  for (const key of firedKeys) {
    if (!key.startsWith(`${today}-`)) firedKeys.delete(key);
  }
  lastPrunedDay = today;
}

type DueTask = {
  taskName: string;
  scheduledTime: string;
  activityType: string;
  clientId: number | null;
  clientName: string | null;
  assignedWorkerId: number | null;
};

async function collectDueTasks(time: string): Promise<DueTask[]> {
  const due: DueTask[] = [];
  const clients = await db.select().from(clientsTable).where(eq(clientsTable.isActive, true));
  const customTasks = await db.select().from(customTasksTable).where(eq(customTasksTable.isActive, true));

  for (const client of clients) {
    const medAssignee = client.assignedNurseId ?? client.assignedWorkerId ?? null;
    const adlAssignee = client.assignedWorkerId ?? client.assignedNurseId ?? null;

    const medSchedule = (client.medicationTimes && client.medicationTimes.length > 0)
      ? client.medicationTimes
      : (MEDICATION_SCHEDULES[client.medicationOption] ?? MEDICATION_SCHEDULES.option1);
    for (const med of medSchedule) {
      if (med.time === time) {
        due.push({
          taskName: med.label,
          scheduledTime: med.time,
          activityType: "medication",
          clientId: client.id,
          clientName: client.name,
          assignedWorkerId: medAssignee,
        });
      }
    }

    for (const adl of ADL_SCHEDULE) {
      if (adl.time === time) {
        due.push({
          taskName: adl.label,
          scheduledTime: adl.time,
          activityType: "adl",
          clientId: client.id,
          clientName: client.name,
          assignedWorkerId: adlAssignee,
        });
      }
    }

    for (const hour of A2PI_HOURS) {
      const t = `${String(hour).padStart(2, "0")}:00`;
      if (t === time) {
        due.push({
          taskName: `A2PI Pemeriksaan ${t}`,
          scheduledTime: t,
          activityType: "a2pi",
          clientId: client.id,
          clientName: client.name,
          assignedWorkerId: adlAssignee,
        });
      }
    }
  }

  for (const t of customTasks) {
    if (t.scheduledTime === time) {
      const client = clients.find(c => c.id === t.clientId);
      if (!client) continue;
      const fallback = t.taskType === "medication"
        ? (client.assignedNurseId ?? client.assignedWorkerId ?? null)
        : (client.assignedWorkerId ?? client.assignedNurseId ?? null);
      due.push({
        taskName: t.label,
        scheduledTime: t.scheduledTime,
        activityType: "custom",
        clientId: client.id,
        clientName: client.name,
        assignedWorkerId: t.assignedWorkerId ?? fallback,
      });
    }
  }

  return due;
}

async function tick() {
  if (tickInFlight) return;
  tickInFlight = true;
  try {
    const time = currentHHMM();
    const day = todayKey();
    pruneFiredKeys(day);
    const due = await collectDueTasks(time);
    if (due.length === 0) return;

    let firedAny = false;
    for (const task of due) {
      const key = `${day}-${time}-${task.activityType}-${task.clientId ?? 0}-${task.taskName}`;
      if (firedKeys.has(key)) continue;
      firedKeys.add(key);
      addAlert({
        taskName: task.taskName,
        scheduledTime: task.scheduledTime,
        activityType: task.activityType,
        clientId: task.clientId,
        clientName: task.clientName,
        assignedWorkerId: task.assignedWorkerId,
      });
      logger.info({
        taskName: task.taskName,
        scheduledTime: task.scheduledTime,
        clientId: task.clientId,
        clientName: task.clientName,
        assignedWorkerId: task.assignedWorkerId,
      }, "task alert fired");
      firedAny = true;
    }

    if (firedAny) {
      ringBuzzer();
      logger.info({ time, count: due.length }, "device buzzer triggered by scheduler");
    }
  } catch (err) {
    logger.error({ err }, "scheduler tick failed");
  } finally {
    tickInFlight = false;
  }
}

let interval: NodeJS.Timeout | null = null;

export function startScheduler(intervalMs = 15_000) {
  if (interval) return;
  interval = setInterval(tick, intervalMs);
  logger.info({ intervalMs }, "task scheduler started");
  void tick();
}

export function stopScheduler() {
  if (interval) clearInterval(interval);
  interval = null;
}

export function clearFiredKeys() {
  firedKeys.clear();
}
