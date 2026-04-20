import { useEffect } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetDashboardSummary,
  useGetTodaySchedule,
  useGetAllLogs,
} from "@workspace/api-client-react";
import { Users, UserCheck, ClipboardList, CheckCircle, Clock, XCircle } from "lucide-react";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    completed: { label: "Selesai", cls: "bg-green-100 text-green-800" },
    pending: { label: "Belum", cls: "bg-yellow-100 text-yellow-800" },
    missed: { label: "Terlepas", cls: "bg-red-100 text-red-800" },
  };
  const s = map[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
  );
}

function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    adl: { label: "ADL", cls: "bg-blue-100 text-blue-700" },
    medication: { label: "Ubatan", cls: "bg-purple-100 text-purple-700" },
    a2pi: { label: "A2PI", cls: "bg-orange-100 text-orange-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
  );
}

export default function AdminDashboard() {
  const auth = getAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const todayStr = new Date().toISOString().split("T")[0];
  const { data: summary } = useGetDashboardSummary();
  const { data: schedule = [] } = useGetTodaySchedule();
  const { data: recentLogs = [] } = useGetAllLogs({ date: todayStr });

  const stats = [
    {
      label: "Jumlah Klien Aktif",
      value: summary?.activeClients ?? 0,
      total: summary?.totalClients ?? 0,
      icon: <Users size={20} className="text-primary" />,
      color: "bg-primary/10",
    },
    {
      label: "Jumlah Pekerja Aktif",
      value: summary?.activeWorkers ?? 0,
      total: summary?.totalWorkers ?? 0,
      icon: <UserCheck size={20} className="text-accent" />,
      color: "bg-accent/10",
    },
    {
      label: "Log Hari Ini",
      value: summary?.logsToday ?? 0,
      icon: <ClipboardList size={20} className="text-chart-5" />,
      color: "bg-chart-5/10",
    },
    {
      label: "Selesai Hari Ini",
      value: summary?.completedToday ?? 0,
      icon: <CheckCircle size={20} className="text-green-600" />,
      color: "bg-green-100",
    },
    {
      label: "Belum Dilakukan",
      value: summary?.pendingToday ?? 0,
      icon: <Clock size={20} className="text-yellow-600" />,
      color: "bg-yellow-100",
    },
    {
      label: "Terlepas",
      value: summary?.missedToday ?? 0,
      icon: <XCircle size={20} className="text-destructive" />,
      color: "bg-red-100",
    },
  ];

  const pendingSchedule = schedule.filter(s => s.status === "pending").slice(0, 8);

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {new Date().toLocaleDateString("ms-MY", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {stats.map((s, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-4 shadow-sm">
              <div className={`w-10 h-10 ${s.color} rounded-lg flex items-center justify-center mb-3`}>
                {s.icon}
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{s.label}</p>
              {s.total !== undefined && (
                <p className="text-xs text-muted-foreground">daripada {s.total}</p>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card border border-card-border rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">Jadual Belum Dilakukan Hari Ini</h2>
            </div>
            {pendingSchedule.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Semua aktiviti telah dilakukan</div>
            ) : (
              <div className="divide-y divide-border">
                {pendingSchedule.map((entry, i) => (
                  <div key={i} className="px-5 py-3 flex items-center gap-3">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{entry.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{entry.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">{entry.clientName}</p>
                    </div>
                    <TypeBadge type={entry.activityType} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-card-border rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">Log Terkini Hari Ini</h2>
            </div>
            {recentLogs.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Tiada log hari ini</div>
            ) : (
              <div className="divide-y divide-border">
                {recentLogs.slice(0, 8).map((log) => (
                  <div key={log.id} className="px-5 py-3 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{log.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">
                        {log.clientName}
                        {log.workerName ? ` — ${log.workerName}` : ""}
                        {" "}&mdash;{" "}
                        {new Date(log.loggedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
