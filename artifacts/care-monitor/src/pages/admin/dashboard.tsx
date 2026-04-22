import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetDashboardSummary,
  useGetTodaySchedule,
  useGetAllLogs,
  useGetClients,
  useGetWorkers,
  useGetReports,
  useUpdateReport,
  useGetAnnouncements,
  useCreateAnnouncement,
  useDeleteAnnouncement,
  getGetReportsQueryKey,
  getGetAnnouncementsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Users, UserCheck, ClipboardList, CheckCircle, Clock, XCircle,
  MessageSquareWarning, AlertTriangle, MessageSquare, Check,
  Megaphone, Trash2, Send,
} from "lucide-react";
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
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
  );
}

function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    adl: { label: "ADL", cls: "bg-blue-100 text-blue-700" },
    medication: { label: "Ubatan", cls: "bg-purple-100 text-purple-700" },
    a2pi: { label: "A2PI", cls: "bg-orange-100 text-orange-700" },
    custom: { label: "Tambahan", cls: "bg-teal-100 text-teal-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
  );
}

type PopupType = "clients" | "workers" | "logs" | "completed" | "pending" | "missed" | null;

export default function AdminDashboard() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const [popup, setPopup] = useState<PopupType>(null);
  const [respondId, setRespondId] = useState<number | null>(null);
  const [respondText, setRespondText] = useState("");
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const todayStr = new Date().toISOString().split("T")[0];
  const { data: summary } = useGetDashboardSummary();
  const { data: schedule = [] } = useGetTodaySchedule();
  const { data: recentLogs = [] } = useGetAllLogs({ date: todayStr });
  const { data: allClients = [] } = useGetClients();
  const { data: allWorkers = [] } = useGetWorkers();
  const { data: reports = [] } = useGetReports({});
  const updateReport = useUpdateReport();

  const { data: announcements = [] } = useGetAnnouncements({});
  const createAnnouncement = useCreateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "current_shift" | "workers" | "nurses">("all");

  const handleCreateAnnouncement = () => {
    if (!annTitle.trim() || !annBody.trim()) {
      toast({ title: "Sila isi tajuk dan mesej", variant: "destructive" });
      return;
    }
    createAnnouncement.mutate({
      data: { title: annTitle.trim(), body: annBody.trim(), audience: annAudience },
    }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetAnnouncementsQueryKey() });
        setAnnTitle("");
        setAnnBody("");
        setAnnAudience("all");
        toast({ title: "Pengumuman dihantar" });
      },
      onError: () => toast({ title: "Gagal hantar pengumuman", variant: "destructive" }),
    });
  };

  const handleDeleteAnnouncement = (id: number) => {
    deleteAnnouncement.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetAnnouncementsQueryKey() });
        toast({ title: "Pengumuman dipadam" });
      },
      onError: () => toast({ title: "Gagal padam", variant: "destructive" }),
    });
  };

  const audienceLabel = (a: string) => {
    if (a === "current_shift") return "Syif Semasa";
    if (a === "workers") return "Pekerja Sahaja";
    if (a === "nurses") return "Jururawat Sahaja";
    return "Semua Staf";
  };

  const pendingSchedule = schedule.filter(s => s.status === "pending");
  const completedLogs = recentLogs.filter(l => l.status === "completed");
  const missedLogs = recentLogs.filter(l => l.status === "missed");
  const activeClients = allClients.filter(c => c.isActive !== false);
  const activeWorkers = allWorkers.filter(w => w.isActive !== false);
  const openReports = reports.filter(r => r.status === "open");

  const stats = [
    { key: "clients" as PopupType, label: "Jumlah Klien Aktif", value: summary?.activeClients ?? 0, total: summary?.totalClients ?? 0, icon: <Users size={20} className="text-primary" />, color: "bg-primary/10" },
    { key: "workers" as PopupType, label: "Jumlah Pekerja Aktif", value: summary?.activeWorkers ?? 0, total: summary?.totalWorkers ?? 0, icon: <UserCheck size={20} className="text-accent" />, color: "bg-accent/10" },
    { key: "logs" as PopupType, label: "Log Hari Ini", value: summary?.logsToday ?? 0, icon: <ClipboardList size={20} className="text-chart-5" />, color: "bg-chart-5/10" },
    { key: "completed" as PopupType, label: "Selesai Hari Ini", value: summary?.completedToday ?? 0, icon: <CheckCircle size={20} className="text-green-600" />, color: "bg-green-100" },
    { key: "pending" as PopupType, label: "Belum Dilakukan", value: summary?.pendingToday ?? 0, icon: <Clock size={20} className="text-yellow-600" />, color: "bg-yellow-100" },
    { key: "missed" as PopupType, label: "Terlepas", value: summary?.missedToday ?? 0, icon: <XCircle size={20} className="text-destructive" />, color: "bg-red-100" },
  ];

  const handleResolve = (id: number, status: "resolved" | "open", response?: string) => {
    updateReport.mutate({ id, data: { status, adminResponse: response ?? null } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetReportsQueryKey() });
        setRespondId(null);
        setRespondText("");
        toast({ title: status === "resolved" ? "Laporan diselesaikan" : "Laporan dibuka semula" });
      },
      onError: () => toast({ title: "Gagal kemaskini", variant: "destructive" }),
    });
  };

  function renderPopupContent() {
    switch (popup) {
      case "clients":
        return (
          <>
            <DialogHeader><DialogTitle>Senarai Klien Aktif ({activeClients.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {activeClients.map(c => (
                <Link key={c.id} href={`/admin/clients/${c.id}`}>
                  <a className="flex items-center gap-3 py-3 px-1 hover:bg-muted/30 rounded-lg" onClick={() => setPopup(null)}>
                    <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-primary font-semibold text-sm">{c.name[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{[c.roomNumber && `Bilik ${c.roomNumber}`, c.diagnosis].filter(Boolean).join(" · ")}</p>
                    </div>
                  </a>
                </Link>
              ))}
            </div>
          </>
        );
      case "workers":
        return (
          <>
            <DialogHeader><DialogTitle>Senarai Pekerja Aktif ({activeWorkers.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {activeWorkers.map(w => (
                <div key={w.id} className="flex items-center gap-3 py-3 px-1">
                  <div className="w-9 h-9 bg-accent/15 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-accent font-semibold text-sm">{w.name[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{w.name}</p>
                    <p className="text-xs text-muted-foreground">{w.email ?? w.phone ?? ""}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${w.role === "nurse" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                    {w.role === "nurse" ? "Jururawat" : "Pekerja"}
                  </span>
                </div>
              ))}
            </div>
          </>
        );
      case "logs":
        return (
          <>
            <DialogHeader><DialogTitle>Semua Log Hari Ini ({recentLogs.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {recentLogs.map(log => (
                <div key={log.id} className="flex items-start gap-3 py-3 px-1">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{log.activityLabel}</p>
                    <p className="text-xs text-muted-foreground">
                      {log.clientName}{log.workerName ? ` — ${log.workerName}` : ""} · {new Date(log.loggedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <StatusBadge status={log.status} />
                </div>
              ))}
            </div>
          </>
        );
      case "completed":
        return (
          <>
            <DialogHeader><DialogTitle>Aktiviti Selesai Hari Ini ({completedLogs.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {completedLogs.map(log => (
                <div key={log.id} className="flex items-start gap-3 py-3 px-1">
                  <CheckCircle size={16} className="text-green-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{log.activityLabel}</p>
                    <p className="text-xs text-muted-foreground">{log.clientName}{log.workerName ? ` — ${log.workerName}` : ""} · {new Date(log.loggedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}</p>
                    {log.notes && <p className="text-xs text-muted-foreground italic mt-0.5">"{log.notes}"</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      case "pending":
        return (
          <>
            <DialogHeader><DialogTitle>Aktiviti Belum Dilakukan ({pendingSchedule.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {pendingSchedule.map((entry, i) => (
                <div key={i} className="flex items-center gap-3 py-3 px-1">
                  <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{entry.scheduledTime}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{entry.activityLabel}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.clientName}
                      {entry.assignedWorkerName ? ` · ${entry.assignedWorkerName}` : ""}
                    </p>
                  </div>
                  <TypeBadge type={entry.activityType} />
                </div>
              ))}
            </div>
          </>
        );
      case "missed":
        return (
          <>
            <DialogHeader><DialogTitle>Aktiviti Terlepas ({missedLogs.length})</DialogTitle></DialogHeader>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {missedLogs.map(log => (
                <div key={log.id} className="flex items-start gap-3 py-3 px-1">
                  <XCircle size={16} className="text-destructive mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{log.activityLabel}</p>
                    <p className="text-xs text-muted-foreground">{log.clientName}{log.workerName ? ` — ${log.workerName}` : ""}</p>
                    {log.notes && <p className="text-xs text-muted-foreground italic mt-0.5">"{log.notes}"</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      default:
        return null;
    }
  }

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
          {stats.map((s) => (
            <button
              key={s.key}
              onClick={() => setPopup(s.key)}
              className="bg-card border border-card-border rounded-xl p-4 shadow-sm text-left hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5 transition-all group"
            >
              <div className={`w-10 h-10 ${s.color} rounded-lg flex items-center justify-center mb-3`}>
                {s.icon}
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-tight group-hover:text-foreground">{s.label}</p>
              {s.total !== undefined && (<p className="text-xs text-muted-foreground">daripada {s.total}</p>)}
              <p className="text-xs text-primary/60 mt-1 opacity-0 group-hover:opacity-100">Klik untuk lihat →</p>
            </button>
          ))}
        </div>

        {/* Announcements section */}
        <div className="bg-card border border-card-border rounded-xl shadow-sm mb-6">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone size={18} className="text-primary" />
              <h2 className="font-semibold text-foreground">Pengumuman Kepada Staf</h2>
            </div>
            <span className="text-xs text-muted-foreground">{announcements.length} pengumuman</span>
          </div>

          <div className="p-5 space-y-3 border-b border-border bg-muted/20">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Tajuk</label>
              <input
                type="text"
                value={annTitle}
                onChange={e => setAnnTitle(e.target.value)}
                placeholder="cth: Mesyuarat staf jam 3 petang"
                className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Mesej</label>
              <textarea
                value={annBody}
                onChange={e => setAnnBody(e.target.value)}
                placeholder="Tulis pengumuman..."
                rows={3}
                className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Hantar Kepada</label>
              <div className="flex flex-wrap gap-2">
                {([
                  { v: "all", l: "Semua Staf" },
                  { v: "current_shift", l: "Syif Semasa Sahaja" },
                  { v: "workers", l: "Pekerja Sahaja" },
                  { v: "nurses", l: "Jururawat Sahaja" },
                ] as const).map(opt => (
                  <button
                    key={opt.v}
                    onClick={() => setAnnAudience(opt.v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      annAudience === opt.v
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={handleCreateAnnouncement}
                disabled={createAnnouncement.isPending}
                className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                <Send size={14} />
                Hantar Pengumuman
              </button>
            </div>
          </div>

          {announcements.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Belum ada pengumuman</div>
          ) : (
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {announcements.map(a => (
                <div key={a.id} className="px-5 py-4 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Megaphone size={15} className="text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground">{a.title}</p>
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                        {audienceLabel(a.audience)}
                      </span>
                    </div>
                    <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{a.body}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(a.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteAnnouncement(a.id)}
                    className="text-muted-foreground hover:text-destructive p-1"
                    title="Padam"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reports section */}
        <div className="bg-card border border-card-border rounded-xl shadow-sm mb-6">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareWarning size={18} className="text-orange-600" />
              <h2 className="font-semibold text-foreground">Laporan & Aduan Pekerja</h2>
              {openReports.length > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
                  {openReports.length} terbuka
                </span>
              )}
            </div>
            <span className="text-xs text-muted-foreground">{reports.length} jumlah</span>
          </div>
          {reports.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Tiada laporan</div>
          ) : (
            <div className="divide-y divide-border max-h-96 overflow-y-auto">
              {reports.slice(0, 10).map(r => (
                <div key={r.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${r.type === "complaint" ? "bg-red-100" : "bg-blue-100"}`}>
                      {r.type === "complaint"
                        ? <AlertTriangle size={15} className="text-red-700" />
                        : <MessageSquare size={15} className="text-blue-700" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{r.title}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${r.type === "complaint" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                          {r.type === "complaint" ? "Aduan" : "Laporan"}
                        </span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${r.status === "open" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}`}>
                          {r.status === "open" ? "Terbuka" : "Selesai"}
                        </span>
                      </div>
                      <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{r.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {r.workerName ?? "Tanpa nama"}
                        {r.clientName ? ` · ${r.clientName}` : ""}
                        {" · "}
                        {new Date(r.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      {r.adminResponse && (
                        <div className="mt-2 p-2 bg-muted/50 rounded-lg">
                          <p className="text-xs font-medium text-foreground">Respon Admin:</p>
                          <p className="text-xs text-foreground whitespace-pre-wrap">{r.adminResponse}</p>
                        </div>
                      )}
                      {respondId === r.id ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            value={respondText}
                            onChange={e => setRespondText(e.target.value)}
                            placeholder="Tulis respons..."
                            rows={2}
                            className="w-full border border-input rounded-lg px-2 py-1.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleResolve(r.id, "resolved", respondText)}
                              className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-green-700"
                            >
                              <Check size={13} />
                              Selesai & Hantar
                            </button>
                            <button
                              onClick={() => { setRespondId(null); setRespondText(""); }}
                              className="border border-border rounded-lg px-3 py-1.5 text-xs hover:bg-muted"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : r.status === "open" ? (
                        <button
                          onClick={() => { setRespondId(r.id); setRespondText(r.adminResponse ?? ""); }}
                          className="mt-2 text-xs text-primary hover:underline"
                        >
                          Balas & tutup laporan →
                        </button>
                      ) : (
                        <button
                          onClick={() => handleResolve(r.id, "open")}
                          className="mt-2 text-xs text-muted-foreground hover:text-primary"
                        >
                          Buka semula
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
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
                {pendingSchedule.slice(0, 8).map((entry, i) => (
                  <div key={i} className="px-5 py-3 flex items-center gap-3">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{entry.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{entry.activityLabel}</p>
                      <p className="text-xs text-muted-foreground">
                        {entry.clientName}
                        {entry.assignedWorkerName ? ` · ${entry.assignedWorkerName}` : ""}
                      </p>
                    </div>
                    <TypeBadge type={entry.activityType} />
                  </div>
                ))}
                {pendingSchedule.length > 8 && (
                  <button
                    onClick={() => setPopup("pending")}
                    className="w-full px-5 py-3 text-xs text-primary hover:bg-muted/30 text-center"
                  >
                    +{pendingSchedule.length - 8} lagi — lihat semua
                  </button>
                )}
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
                        {log.clientName}{log.workerName ? ` — ${log.workerName}` : ""} — {new Date(log.loggedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
                {recentLogs.length > 8 && (
                  <button
                    onClick={() => setPopup("logs")}
                    className="w-full px-5 py-3 text-xs text-primary hover:bg-muted/30 text-center"
                  >
                    +{recentLogs.length - 8} lagi — lihat semua
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={popup !== null} onOpenChange={(open) => !open && setPopup(null)}>
        <DialogContent className="max-w-md">{renderPopupContent()}</DialogContent>
      </Dialog>
    </AppShell>
  );
}
