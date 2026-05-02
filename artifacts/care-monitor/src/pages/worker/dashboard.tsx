import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetWorkerClients,
  useGetReports,
  useCreateReport,
  useUpdateReport,
  useDeleteReport,
  useGetWorker,
  useSetWorkerShift,
  useGetAnnouncements,
  getGetWorkerClientsQueryKey,
  getGetReportsQueryKey,
  getGetWorkerQueryKey,
  getGetAnnouncementsQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Users, ChevronRight, Clock, MessageSquareWarning, Plus,
  AlertTriangle, MessageSquare, Pencil, Trash2, Power, Circle, Megaphone,
  Bell, X,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

const BASE_URL = import.meta.env.BASE_URL;

type TaskAlert = {
  id: string;
  taskName: string;
  scheduledTime: string;
  activityType: string;
  clientId: number | null;
  clientName: string | null;
  assignedWorkerId: number | null;
  createdAt: string;
};

function playBeep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
    setTimeout(() => ctx.close().catch(() => undefined), 800);
  } catch {
    // ignore
  }
}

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
    custom: { label: "Tambahan", cls: "bg-teal-100 text-teal-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
}

type PopupType = "clients" | "tasks" | null;

export default function WorkerDashboard() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const [popup, setPopup] = useState<PopupType>(null);
  const [reportModal, setReportModal] = useState(false);
  const [editReportId, setEditReportId] = useState<number | null>(null);
  const [deleteReportId, setDeleteReportId] = useState<number | null>(null);
  const [reportForm, setReportForm] = useState({
    type: "report",
    title: "",
    description: "",
    clientId: "",
  });
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "worker") navigate("/");
  }, [auth]);

  const workerId = auth?.workerId ?? 0;
  const { data: clients = [], isLoading } = useGetWorkerClients(workerId, {
    query: { enabled: !!workerId, queryKey: getGetWorkerClientsQueryKey(workerId) }
  });
  const { data: workerInfo } = useGetWorker(workerId, {
    query: { enabled: !!workerId, queryKey: getGetWorkerQueryKey(workerId) }
  });
  const setShift = useSetWorkerShift();
  const { data: announcements = [] } = useGetAnnouncements(
    { forWorkerId: workerId },
    { query: { enabled: !!workerId, queryKey: getGetAnnouncementsQueryKey({ forWorkerId: workerId }) } }
  );
  const audienceLabel = (a: string) => {
    if (a === "current_shift") return "Syif Semasa";
    if (a === "workers") return "Pekerja";
    if (a === "nurses") return "Jururawat";
    return "Semua Staf";
  };
  const [shiftPrompt, setShiftPrompt] = useState(false);
  const [endShiftConfirm, setEndShiftConfirm] = useState(false);
  const [activeAlerts, setActiveAlerts] = useState<TaskAlert[]>([]);
  const seenAlertIds = useRef<Set<string>>(new Set());

  // Request browser notification permission once
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  // Poll task alerts only while the worker is on shift. When off shift we stop
  // polling entirely, clear any visible alerts, and reset the seen-set so they'll
  // re-arrive cleanly on the next shift. Announcements use a separate channel
  // and continue to work regardless of shift state.
  useEffect(() => {
    if (!workerId) return;
    if (!workerInfo?.isOnline) {
      setActiveAlerts([]);
      seenAlertIds.current.clear();
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${BASE_URL}api/alerts?workerId=${workerId}`, { cache: "no-store" });
        if (!res.ok) return;
        const list = (await res.json()) as TaskAlert[];
        if (cancelled) return;
        setActiveAlerts(list);
        for (const a of list) {
          if (seenAlertIds.current.has(a.id)) continue;
          seenAlertIds.current.add(a.id);
          playBeep();
          if ("Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(`Tugasan: ${a.taskName}`, {
                body: `${a.scheduledTime}${a.clientName ? ` · ${a.clientName}` : ""}`,
                tag: a.id,
              });
            } catch {
              // ignore
            }
          }
          toast({ title: `Tugasan: ${a.taskName}`, description: `${a.scheduledTime}${a.clientName ? ` · ${a.clientName}` : ""}` });
        }
      } catch {
        // ignore
      }
    };
    load();
    const t = setInterval(load, 20_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [workerId, workerInfo?.isOnline]);

  const dismissAlert = async (id: string) => {
    try {
      await fetch(`${BASE_URL}api/alerts/${id}/dismiss`, { method: "POST" });
    } catch {
      // ignore
    }
    setActiveAlerts(prev => prev.filter(a => a.id !== id));
  };

  // After login: ask "start shift?" if not already online and not asked today
  useEffect(() => {
    if (!workerInfo || !workerId) return;
    const todayKey = `shiftPromptShown_${workerId}_${new Date().toISOString().split("T")[0]}`;
    if (workerInfo.isOnline) return; // already on shift
    if (localStorage.getItem(todayKey)) return; // already asked today
    setShiftPrompt(true);
    localStorage.setItem(todayKey, "1");
  }, [workerInfo, workerId]);

  const handleSetShift = (active: boolean) => {
    if (!workerId) {
      toast({ title: "Sesi pekerja tiada — sila log masuk semula", variant: "destructive" });
      return;
    }
    setShift.mutate({ id: workerId, data: { active } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetWorkerQueryKey(workerId) });
        // Re-fetch the worker's client and task lists since shift state
        // gates visibility (off shift → empty list).
        qc.invalidateQueries({ queryKey: getGetWorkerClientsQueryKey(workerId) });
        qc.invalidateQueries({ queryKey: ["workerTodayTasks", workerId] });
        setShiftPrompt(false);
        setEndShiftConfirm(false);
        toast({
          title: active ? "Syif bermula — anda kini dalam talian" : "Syif tamat — anda kini luar talian",
        });
      },
      onError: (err: any) => {
        // eslint-disable-next-line no-console
        console.error("setShift failed", err);
        const detail = err?.data?.error ?? err?.message ?? "Sila cuba lagi";
        toast({
          title: active ? "Gagal mula syif" : "Gagal tamat syif",
          description: String(detail),
          variant: "destructive",
        });
      },
    });
  };
  // Worker-specific today-tasks: server applies the same shift+role+gender rules as /clients.
  // Returns only PENDING tasks for the worker's visible clients, so no client-side filtering needed.
  const workerTasksKey = ["workerTodayTasks", workerId] as const;
  const { data: mySchedule = [] } = useQuery({
    queryKey: workerTasksKey,
    queryFn: async () => {
      if (!workerId) return [];
      const res = await fetch(`${BASE_URL}api/workers/${workerId}/today-tasks`);
      if (!res.ok) return [];
      return res.json() as Promise<Array<{
        clientId: number;
        clientName: string;
        activityType: string;
        activityLabel: string;
        scheduledTime: string;
        status: string;
        logId: number | null;
      }>>;
    },
    enabled: !!workerId,
    refetchInterval: 60_000,
  });

  const { data: myReports = [] } = useGetReports(
    { workerId },
    { query: { enabled: !!workerId, queryKey: getGetReportsQueryKey({ workerId }) } }
  );
  const createReport = useCreateReport();
  const updateReport = useUpdateReport();
  const deleteReport = useDeleteReport();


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

  const openCreateReport = () => {
    setEditReportId(null);
    setReportForm({ type: "report", title: "", description: "", clientId: "" });
    setReportModal(true);
  };

  const openEditReport = (r: typeof myReports[0]) => {
    setEditReportId(r.id);
    setReportForm({
      type: r.type,
      title: r.title,
      description: r.description,
      clientId: r.clientId ? String(r.clientId) : "",
    });
    setReportModal(true);
  };

  const handleSubmitReport = () => {
    if (!reportForm.title.trim() || !reportForm.description.trim()) {
      toast({ title: "Tajuk dan keterangan diperlukan", variant: "destructive" });
      return;
    }
    const onDone = (created: boolean) => {
      qc.invalidateQueries({ queryKey: getGetReportsQueryKey({ workerId }) });
      setReportModal(false);
      setEditReportId(null);
      setReportForm({ type: "report", title: "", description: "", clientId: "" });
      toast({ title: created ? "Laporan dihantar kepada admin" : "Laporan dikemaskini" });
    };
    if (editReportId != null) {
      updateReport.mutate({
        id: editReportId,
        data: {
          type: reportForm.type,
          title: reportForm.title,
          description: reportForm.description,
          clientId: reportForm.clientId ? parseInt(reportForm.clientId) : null,
        }
      }, {
        onSuccess: () => onDone(false),
        onError: () => toast({ title: "Gagal kemaskini laporan", variant: "destructive" }),
      });
    } else {
      createReport.mutate({
        data: {
          workerId,
          clientId: reportForm.clientId ? parseInt(reportForm.clientId) : null,
          type: reportForm.type,
          title: reportForm.title,
          description: reportForm.description,
        }
      }, {
        onSuccess: () => onDone(true),
        onError: () => toast({ title: "Gagal hantar laporan", variant: "destructive" }),
      });
    }
  };

  const handleDeleteReport = (id: number) => {
    deleteReport.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetReportsQueryKey({ workerId }) });
        setDeleteReportId(null);
        toast({ title: "Laporan dipadam" });
      },
      onError: () => toast({ title: "Gagal padam laporan", variant: "destructive" }),
    });
  };

  function renderPopupContent() {
    switch (popup) {
      case "clients":
        return (
          <>
            <DialogHeader><DialogTitle>Klien Saya ({clients.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {clients.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Tiada klien ditugaskan</p>}
              {clients.map(c => (
                <Link key={c.id} href={`/worker/clients/${c.id}`}>
                  <a className="flex items-center gap-3 py-3 px-1 hover:bg-muted/30 rounded-lg" onClick={() => setPopup(null)}>
                    <div className="w-9 h-9 bg-accent/15 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-accent font-semibold text-sm">{c.name[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{c.name}</p>
                      {c.roomNumber && <p className="text-xs text-muted-foreground">Bilik {c.roomNumber}</p>}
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
            <DialogHeader><DialogTitle>Semua Tugasan Belum Selesai ({mySchedule.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {mySchedule.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Semua tugasan selesai</p>}
              {mySchedule.map((entry, i) => {
                const isOverdue = entry.scheduledTime < currentTime;
                return (
                  <div key={i} className="flex items-center gap-3 py-3 px-1">
                    <span className={`text-xs font-mono w-12 shrink-0 ${isOverdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>{entry.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{entry.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">{entry.clientName}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <TypeBadge type={entry.activityType} />
                      {isOverdue && <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">Lambat</span>}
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
      <Dialog open={shiftPrompt} onOpenChange={(open) => !open && setShiftPrompt(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Masuk syif sekarang?</DialogTitle>
            <DialogDescription>
              Adakah anda mahu mula syif sekarang? Jika ya, status anda akan dipaparkan sebagai online.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              onClick={() => setShiftPrompt(false)}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted"
            >
              Tidak
            </button>
            <button
              onClick={() => handleSetShift(true)}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
            >
              Ya, masuk syif
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="p-6 max-w-4xl mx-auto">
        <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Selamat datang, {auth?.workerName ?? "Pekerja"}</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {new Date().toLocaleDateString("ms-MY", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>
          {workerInfo && (
            workerInfo.isOnline ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-3 py-2 rounded-lg text-sm font-medium">
                  <Circle size={8} className="fill-green-600 text-green-600 animate-pulse" />
                  <span>Dalam talian</span>
                  {workerInfo.shiftStartedAt && (
                    <span className="text-xs text-green-700/80">
                      sejak {new Date(workerInfo.shiftStartedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setEndShiftConfirm(true)}
                  className="flex items-center gap-1.5 border border-border text-foreground px-3 py-2 rounded-lg text-sm font-medium hover:bg-muted"
                >
                  <Power size={14} />
                  Tamat Syif
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShiftPrompt(true)}
                className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm font-medium hover:bg-primary/90"
              >
                <Power size={14} />
                Mula Syif
              </button>
            )
          )}
        </div>

        {activeAlerts.length > 0 && (
          <div className="mb-6 space-y-2">
            {activeAlerts.map(a => (
              <div key={a.id} className="bg-red-50 border border-red-300 rounded-xl p-4 flex items-start gap-3 animate-pulse">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <Bell size={16} className="text-red-700" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-red-900">Tugasan: {a.taskName}</p>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-200 text-red-900 font-medium font-mono">
                      {a.scheduledTime}
                    </span>
                  </div>
                  {a.clientName && (
                    <p className="text-sm text-red-900/80 mt-1">Klien: {a.clientName}</p>
                  )}
                  <p className="text-xs text-red-700/70 mt-1">
                    {new Date(a.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <button
                  onClick={() => dismissAlert(a.id)}
                  title="Tutup"
                  className="p-1.5 rounded-lg hover:bg-red-100"
                >
                  <X size={16} className="text-red-700" />
                </button>
              </div>
            ))}
          </div>
        )}

        {announcements.length > 0 && (
          <div className="mb-6 space-y-2">
            {announcements.slice(0, 5).map(a => (
              <div key={a.id} className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                  <Megaphone size={16} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-foreground">{a.title}</p>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-medium">
                      {audienceLabel(a.audience)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{a.body}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(a.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {stats.map((s) => (
            <button
              key={s.key}
              onClick={() => setPopup(s.key)}
              className="bg-card border border-card-border rounded-xl p-5 shadow-sm text-left hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5 transition-all group"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 ${s.color} rounded-lg flex items-center justify-center`}>{s.icon}</div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground group-hover:text-foreground">{s.label}</p>
                  <p className="text-xs text-muted-foreground">{s.sublabel}</p>
                </div>
              </div>
              <p className="text-3xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-primary/60 mt-1 opacity-0 group-hover:opacity-100">Klik untuk lihat →</p>
            </button>
          ))}
        </div>

        {/* Reports section */}
        <div className="bg-card border border-card-border rounded-xl shadow-sm mb-6">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareWarning size={18} className="text-orange-600" />
              <h2 className="font-semibold text-foreground">Laporan & Aduan Saya</h2>
            </div>
            <button
              onClick={openCreateReport}
              className="flex items-center gap-1.5 bg-orange-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-orange-700 shadow-sm"
            >
              <Plus size={14} />
              Buat Laporan
            </button>
          </div>
          {myReports.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              <MessageSquareWarning size={32} className="mx-auto mb-2 opacity-30" />
              <p>Anda belum membuat sebarang laporan</p>
              <p className="text-xs mt-1">Klik "Buat Laporan" untuk laporkan masalah atau aduan kepada admin</p>
            </div>
          ) : (
            <div className="divide-y divide-border max-h-72 overflow-y-auto">
              {myReports.slice(0, 6).map(r => (
                <div key={r.id} className="px-5 py-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${r.type === "complaint" ? "bg-red-100" : "bg-blue-100"}`}>
                      {r.type === "complaint"
                        ? <AlertTriangle size={14} className="text-red-700" />
                        : <MessageSquare size={14} className="text-blue-700" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{r.title}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${r.status === "open" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}`}>
                          {r.status === "open" ? "Terbuka" : "Selesai"}
                        </span>
                      </div>
                      <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{r.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {r.clientName ? `${r.clientName} · ` : ""}
                        {new Date(r.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      {r.adminResponse && (
                        <div className="mt-1.5 p-2 bg-muted/50 rounded-lg">
                          <p className="text-xs font-medium">Respon Admin:</p>
                          <p className="text-xs whitespace-pre-wrap">{r.adminResponse}</p>
                        </div>
                      )}
                    </div>
                    {r.status === "open" && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditReport(r)}
                          title="Edit laporan"
                          className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                        >
                          <Pencil size={14} className="text-muted-foreground" />
                        </button>
                        <button
                          onClick={() => setDeleteReportId(r.id)}
                          title="Padam laporan"
                          className="p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                        >
                          <Trash2 size={14} className="text-destructive" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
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
                  <button onClick={() => setPopup("tasks")} className="w-full px-5 py-3 text-xs text-primary hover:bg-muted/30 text-center">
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
                    <a className="flex items-center gap-3 px-5 py-3 hover:bg-muted/30">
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
        <DialogContent className="max-w-md">{renderPopupContent()}</DialogContent>
      </Dialog>

      <Dialog open={reportModal} onOpenChange={(open) => { if (!open) { setReportModal(false); setEditReportId(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editReportId ? "Kemaskini Laporan" : "Buat Laporan / Aduan"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Jenis</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: "report", label: "Laporan", icon: <MessageSquare size={14} />, color: "blue" },
                  { value: "complaint", label: "Aduan", icon: <AlertTriangle size={14} />, color: "red" },
                ].map(t => (
                  <button
                    key={t.value}
                    onClick={() => setReportForm(f => ({ ...f, type: t.value }))}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                      reportForm.type === t.value
                        ? t.color === "red" ? "border-red-400 bg-red-50 text-red-700" : "border-blue-400 bg-blue-50 text-blue-700"
                        : "border-border hover:bg-muted/30"
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Tajuk *</label>
              <input
                value={reportForm.title}
                onChange={e => setReportForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Contoh: Ubatan kehabisan stok"
                className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Berkaitan Klien (pilihan)</label>
              <select
                value={reportForm.clientId}
                onChange={e => setReportForm(f => ({ ...f, clientId: e.target.value }))}
                className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">— Tiada klien spesifik —</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Keterangan *</label>
              <textarea
                value={reportForm.description}
                onChange={e => setReportForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Terangkan masalah atau laporan secara terperinci..."
                rows={4}
                className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>
          </div>
          <div className="flex gap-3 mt-2">
            <button onClick={() => { setReportModal(false); setEditReportId(null); }} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
            <button
              onClick={handleSubmitReport}
              disabled={createReport.isPending || updateReport.isPending}
              className="flex-1 bg-orange-600 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-orange-700 disabled:opacity-50"
            >
              {editReportId ? "Kemaskini" : "Hantar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={shiftPrompt} onOpenChange={(open) => !open && setShiftPrompt(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Mula Syif Sekarang?</DialogTitle></DialogHeader>
          <div className="flex items-center justify-center py-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Power size={28} className="text-primary" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Tandakan diri anda sebagai <strong className="text-foreground">dalam talian</strong> dan mula syif kerja anda?
          </p>
          <div className="flex gap-3 mt-2">
            <button
              onClick={() => setShiftPrompt(false)}
              className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted"
            >
              Tidak
            </button>
            <button
              onClick={() => handleSetShift(true)}
              disabled={setShift.isPending}
              className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              Ya, Mula Syif
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={endShiftConfirm} onOpenChange={(open) => !open && setEndShiftConfirm(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Tamatkan Syif?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Anda akan ditandakan sebagai luar talian.</p>
          <div className="flex gap-3 mt-2">
            <button onClick={() => setEndShiftConfirm(false)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
            <button
              onClick={() => handleSetShift(false)}
              disabled={setShift.isPending}
              className="flex-1 bg-destructive text-destructive-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-destructive/90 disabled:opacity-50"
            >
              Tamat Syif
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteReportId !== null} onOpenChange={(open) => !open && setDeleteReportId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Padam Laporan?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Tindakan ini tidak boleh diundur.</p>
          <div className="flex gap-3 mt-2">
            <button onClick={() => setDeleteReportId(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
            <button
              onClick={() => deleteReportId && handleDeleteReport(deleteReportId)}
              disabled={deleteReport.isPending}
              className="flex-1 bg-destructive text-destructive-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-destructive/90 disabled:opacity-50"
            >
              Padam
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
