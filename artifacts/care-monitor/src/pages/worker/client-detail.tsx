import { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetClient,
  useGetClientLogs,
  useGetTodaySchedule,
  useCreateCareLog,
  getGetClientLogsQueryKey,
  getGetTodayScheduleQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CheckCircle2, XCircle, Clock, ClipboardList } from "lucide-react";

function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    adl: { label: "ADL", cls: "bg-blue-100 text-blue-700" },
    medication: { label: "Ubatan", cls: "bg-purple-100 text-purple-700" },
    a2pi: { label: "A2PI", cls: "bg-orange-100 text-orange-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
}

export default function WorkerClientDetail() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const clientId = parseInt(params.id);

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "worker") navigate("/");
  }, [auth]);

  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: client, isLoading } = useGetClient(clientId);
  const todayStr = new Date().toISOString().split("T")[0];
  const { data: logs = [] } = useGetClientLogs(clientId, { date: todayStr }, {
    query: { enabled: !!clientId, queryKey: getGetClientLogsQueryKey(clientId, { date: todayStr }) }
  });
  const { data: schedule = [] } = useGetTodaySchedule();
  const createLog = useCreateCareLog();

  const [logModal, setLogModal] = useState<{
    activityType: string;
    activityLabel: string;
    scheduledTime: string;
    applyAll?: boolean;
  } | null>(null);
  const [logForm, setLogForm] = useState({ status: "completed", notes: "" });

  const clientSchedule = schedule.filter(s => s.clientId === clientId);
  const remainingActivities = clientSchedule.filter(entry => !logs.some(l => l.activityLabel === entry.activityLabel));

  const isLogged = (activityLabel: string) =>
    logs.some(l => l.activityLabel === activityLabel);

  const getLogForActivity = (activityLabel: string) =>
    logs.find(l => l.activityLabel === activityLabel);

  const handleLogActivity = () => {
    if (!logModal) return;
    const targetEntries = logModal.applyAll
      ? remainingActivities.filter(entry => entry.activityLabel === logModal.activityLabel && entry.scheduledTime === logModal.scheduledTime)
      : [logModal];
    if (targetEntries.length === 0) return;

    const createNext = (index: number) => {
      const entry = targetEntries[index];
      if (!entry) return;
      createLog.mutate(
        {
          id: clientId,
          data: {
            workerId: auth?.workerId ?? null,
            activityType: entry.activityType,
            activityLabel: entry.activityLabel,
            status: logForm.status,
            notes: logForm.notes || null,
          },
        },
        {
          onSuccess: () => {
            if (index + 1 < targetEntries.length) {
              createNext(index + 1);
              return;
            }
            qc.invalidateQueries({ queryKey: getGetClientLogsQueryKey(clientId, { date: todayStr }) });
            qc.invalidateQueries({ queryKey: getGetTodayScheduleQueryKey() });
            setLogModal(null);
            setLogForm({ status: "completed", notes: "" });
            toast({ title: logModal.applyAll ? "Kumpulan aktiviti direkod" : "Aktiviti direkod" });
          },
          onError: () => toast({ title: "Gagal merekod", variant: "destructive" }),
        }
      );
    };

    createNext(0);
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="p-6">
          <div className="h-64 bg-muted rounded-xl animate-pulse" />
        </div>
      </AppShell>
    );
  }

  const completedCount = logs.filter(l => l.status === "completed").length;
  const totalCount = clientSchedule.length;

  return (
    <AppShell>
      <div className="p-6 max-w-3xl mx-auto">
        <Link href="/worker">
          <a className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-5 transition-colors">
            <ArrowLeft size={16} />
            Kembali ke dashboard
          </a>
        </Link>

        {client && (
          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 bg-accent/15 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-accent text-xl font-bold">{client.name[0]}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{client.name}</h1>
              <div className="flex flex-wrap gap-2 mt-1">
                {client.roomNumber && (
                  <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">Bilik {client.roomNumber}</span>
                )}
                {client.diagnosis && (
                  <span className="text-xs text-muted-foreground">{client.diagnosis}</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="bg-card border border-card-border rounded-xl p-4 shadow-sm mb-5 flex items-center gap-6">
          <div>
            <p className="text-xs text-muted-foreground">Selesai hari ini</p>
            <p className="text-2xl font-bold text-foreground">{completedCount}/{totalCount}</p>
          </div>
          <div className="flex-1 bg-muted rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all"
              style={{ width: totalCount ? `${(completedCount / totalCount) * 100}%` : "0%" }}
            />
          </div>
          <p className="text-sm text-muted-foreground text-right">
            {totalCount ? Math.round((completedCount / totalCount) * 100) : 0}%
          </p>
        </div>

        <div className="bg-card border border-card-border rounded-xl shadow-sm overflow-hidden mb-5">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <ClipboardList size={16} className="text-muted-foreground" />
            <h2 className="font-semibold text-foreground">Jadual Hari Ini</h2>
          </div>
          {clientSchedule.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">Tiada jadual</div>
          ) : (
            <div className="divide-y divide-border">
              {clientSchedule.map((entry, i) => {
                const log = getLogForActivity(entry.activityLabel);
                const done = !!log;
                return (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{entry.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                        {entry.activityLabel}
                      </p>
                      {log?.notes && <p className="text-xs text-muted-foreground mt-0.5">{log.notes}</p>}
                    </div>
                    <TypeBadge type={entry.activityType} />
                    {done ? (
                      <span className={`flex items-center gap-1 text-xs font-medium ${log.status === "completed" ? "text-green-600" : log.status === "missed" ? "text-destructive" : "text-yellow-600"}`}>
                        {log.status === "completed" ? <CheckCircle2 size={15} /> : log.status === "missed" ? <XCircle size={15} /> : <Clock size={15} />}
                        {log.status === "completed" ? "Selesai" : log.status === "missed" ? "Terlepas" : "Belum"}
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          setLogModal({ activityType: entry.activityType, activityLabel: entry.activityLabel, scheduledTime: entry.scheduledTime });
                          setLogForm({ status: "completed", notes: "" });
                        }}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Rekod
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Log modal */}
        {logModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-xl border border-card-border w-full max-w-md flex flex-col max-h-[95vh] sm:max-h-[90vh]">
              <div className="px-6 pt-5 pb-3 border-b border-border shrink-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold">Rekod Aktiviti</h2>
                  <p className="text-sm text-muted-foreground truncate">{logModal.activityLabel}</p>
                </div>
                <button onClick={() => setLogModal(null)} className="text-muted-foreground hover:text-foreground text-2xl leading-none px-2 -mr-2 shrink-0" aria-label="Tutup">×</button>
              </div>
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Status</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: "completed", label: "Selesai", cls: "text-green-700 border-green-300 bg-green-50" },
                      { value: "missed", label: "Terlepas", cls: "text-red-700 border-red-300 bg-red-50" },
                      { value: "pending", label: "Belum", cls: "text-yellow-700 border-yellow-300 bg-yellow-50" },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setLogForm(f => ({ ...f, status: opt.value }))}
                        className={`py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${
                          logForm.status === opt.value ? `${opt.cls} border-2` : "border-border text-foreground hover:bg-muted"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setLogModal(m => m ? { ...m, applyAll: true } : m)}
                    disabled={createLog.isPending}
                    className="mt-2 inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium rounded-md border border-primary text-primary hover:bg-primary/5 disabled:opacity-50 transition-colors"
                  >
                    Semua
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nota (pilihan)</label>
                  <textarea
                    value={logForm.notes}
                    onChange={e => setLogForm(f => ({ ...f, notes: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    rows={3}
                    placeholder="Tambah nota jika perlu..."
                  />
                </div>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0 bg-card sm:rounded-b-2xl" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <button onClick={() => setLogModal(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted transition-colors">Batal</button>
                <button
                  onClick={handleLogActivity}
                  disabled={createLog.isPending}
                  className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
