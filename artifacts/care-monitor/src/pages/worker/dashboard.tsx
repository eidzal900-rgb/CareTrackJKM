import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetWorkerClients,
  useGetTodaySchedule,
  getGetWorkerClientsQueryKey,
} from "@workspace/api-client-react";
import { Users, ChevronRight, Clock, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    completed: { label: "Selesai", cls: "bg-green-100 text-green-800" },
    pending: { label: "Belum", cls: "bg-yellow-100 text-yellow-800" },
    missed: { label: "Terlepas", cls: "bg-red-100 text-red-800" },
  };
  const s = map[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
}

function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    adl: { label: "ADL", cls: "bg-blue-100 text-blue-700" },
    medication: { label: "Ubatan", cls: "bg-purple-100 text-purple-700" },
    a2pi: { label: "A2PI", cls: "bg-orange-100 text-orange-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
}

type PopupType = "clients" | "tasks" | null;

export default function WorkerDashboard() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const [popup, setPopup] = useState<PopupType>(null);

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "worker") navigate("/");
  }, [auth]);

  const workerId = auth?.workerId ?? 0;
  const { data: clients = [], isLoading } = useGetWorkerClients(workerId, {
    query: { enabled: !!workerId, queryKey: getGetWorkerClientsQueryKey(workerId) }
  });
  const { data: schedule = [] } = useGetTodaySchedule();

  const mySchedule = schedule.filter(s =>
    clients.some(c => c.id === s.clientId) && s.status === "pending"
  );

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const upcomingTasks = mySchedule.filter(s => s.scheduledTime >= currentTime).slice(0, 5);

  const stats = [
    {
      key: "clients" as PopupType,
      label: "Klien Diuruskan",
      value: clients.length,
      icon: <Users size={20} className="text-primary" />,
      color: "bg-primary/10",
      sublabel: clients.length === 0 ? "Tiada klien" : `${clients.length} klien aktif`,
    },
    {
      key: "tasks" as PopupType,
      label: "Tugasan Belum Selesai",
      value: mySchedule.length,
      icon: <Clock size={20} className="text-yellow-600" />,
      color: "bg-yellow-100",
      sublabel: upcomingTasks.length > 0 ? `${upcomingTasks.length} akan datang` : "Tiada tugasan",
    },
  ];

  function renderPopupContent() {
    switch (popup) {
      case "clients":
        return (
          <>
            <DialogHeader>
              <DialogTitle>Klien Saya ({clients.length})</DialogTitle>
            </DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {clients.length === 0 && (
                <p className="text-sm text-muted-foreground py-4 text-center">Tiada klien ditugaskan</p>
              )}
              {clients.map(c => (
                <Link key={c.id} href={`/worker/clients/${c.id}`}>
                  <a
                    className="flex items-center gap-3 py-3 px-1 hover:bg-muted/30 rounded-lg transition-colors"
                    onClick={() => setPopup(null)}
                  >
                    <div className="w-9 h-9 bg-accent/15 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-accent font-semibold text-sm">{c.name[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{c.name}</p>
                      {c.roomNumber && (
                        <p className="text-xs text-muted-foreground">Bilik {c.roomNumber}</p>
                      )}
                    </div>
                    <ChevronRight size={15} className="text-muted-foreground shrink-0" />
                  </a>
                </Link>
              ))}
            </div>
          </>
        );

      case "tasks":
        return (
          <>
            <DialogHeader>
              <DialogTitle>Semua Tugasan Belum Selesai ({mySchedule.length})</DialogTitle>
            </DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {mySchedule.length === 0 && (
                <p className="text-sm text-muted-foreground py-4 text-center">Semua tugasan selesai</p>
              )}
              {mySchedule.map((entry, i) => {
                const isOverdue = entry.scheduledTime < currentTime;
                return (
                  <div key={i} className="flex items-center gap-3 py-3 px-1">
                    <span className={`text-xs font-mono w-12 shrink-0 ${isOverdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                      {entry.scheduledTime}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{entry.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">{entry.clientName}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <TypeBadge type={entry.activityType} />
                      {isOverdue && (
                        <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">Lambat</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        );

      default:
        return null;
    }
  }

  return (
    <AppShell>
      <div className="p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">
            Selamat datang, {auth?.workerName ?? "Pekerja"}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {new Date().toLocaleDateString("ms-MY", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {stats.map((s) => (
            <button
              key={s.key}
              onClick={() => setPopup(s.key)}
              className="bg-card border border-card-border rounded-xl p-5 shadow-sm text-left hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer group"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 ${s.color} rounded-lg flex items-center justify-center`}>
                  {s.icon}
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.sublabel}</p>
                </div>
              </div>
              <p className="text-3xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-primary/60 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Klik untuk lihat →</p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card border border-card-border rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <Clock size={16} className="text-muted-foreground" />
              <h2 className="font-semibold text-foreground">Tugasan Akan Datang</h2>
            </div>
            {upcomingTasks.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Tiada tugasan belum selesai</div>
            ) : (
              <div className="divide-y divide-border">
                {upcomingTasks.map((entry, i) => (
                  <div key={i} className="px-5 py-3 flex items-center gap-3">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{entry.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{entry.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">{entry.clientName}</p>
                    </div>
                    <StatusBadge status={entry.status} />
                  </div>
                ))}
                {mySchedule.length > 5 && (
                  <button
                    onClick={() => setPopup("tasks")}
                    className="w-full px-5 py-3 text-xs text-primary hover:bg-muted/30 transition-colors text-center"
                  >
                    +{mySchedule.length - 5} tugasan lagi — lihat semua
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="bg-card border border-card-border rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <Users size={16} className="text-muted-foreground" />
              <h2 className="font-semibold text-foreground">Klien Saya</h2>
            </div>
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[...Array(3)].map((_, i) => <div key={i} className="h-14 bg-muted rounded-lg animate-pulse" />)}
              </div>
            ) : clients.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                <p>Tiada klien ditugaskan kepada anda</p>
                <p className="text-xs mt-1">Hubungi pentadbir untuk penugasan</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {clients.map(c => (
                  <Link key={c.id} href={`/worker/clients/${c.id}`}>
                    <a className="flex items-center gap-3 px-5 py-3 hover:bg-muted/30 transition-colors">
                      <div className="w-9 h-9 bg-accent/15 rounded-full flex items-center justify-center shrink-0">
                        <span className="text-accent font-semibold text-sm">{c.name[0]}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{c.name}</p>
                        {c.roomNumber && <p className="text-xs text-muted-foreground">Bilik {c.roomNumber}</p>}
                      </div>
                      <ChevronRight size={15} className="text-muted-foreground shrink-0" />
                    </a>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={popup !== null} onOpenChange={(open) => !open && setPopup(null)}>
        <DialogContent className="max-w-md">
          {renderPopupContent()}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
