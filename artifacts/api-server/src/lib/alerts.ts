export type TaskAlert = {
  id: string;
  taskName: string;
  scheduledTime: string;
  activityType: string;
  clientId: number | null;
  clientName: string | null;
  assignedWorkerId: number | null;
  createdAt: string;
};

const alerts: TaskAlert[] = [];
const MAX_ALERTS = 50;

export function addAlert(alert: Omit<TaskAlert, "id" | "createdAt">): TaskAlert {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const full: TaskAlert = { ...alert, id, createdAt: new Date().toISOString() };
  alerts.unshift(full);
  if (alerts.length > MAX_ALERTS) alerts.length = MAX_ALERTS;
  return full;
}

export function listAlerts(workerId?: number): TaskAlert[] {
  if (workerId == null) return [...alerts];
  return alerts.filter(a => a.assignedWorkerId == null || a.assignedWorkerId === workerId);
}

export function dismissAlert(id: string): boolean {
  const idx = alerts.findIndex(a => a.id === id);
  if (idx === -1) return false;
  alerts.splice(idx, 1);
  return true;
}

export function clearAllAlerts(): void {
  alerts.length = 0;
}
