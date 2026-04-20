import { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetClient,
  useGetClientLogs,
  useGetClientSchedule,
  useUpdateClientSchedule,
  useGetWorkers,
  useUpdateClient,
  getGetClientQueryKey,
  getGetClientLogsQueryKey,
  getGetClientScheduleQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, User, ClipboardList, Calendar, Save } from "lucide-react";

const medOptions = [
  { value: "option1", label: "Pilihan 1 — 8:00 pagi sahaja" },
  { value: "option2", label: "Pilihan 2 — 8:00 pagi & 8:00 malam" },
  { value: "option3", label: "Pilihan 3 — 7:00 pagi, 3:00 ptg, 11:00 malam" },
];

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    completed: { label: "Selesai", cls: "bg-green-100 text-green-800" },
    pending: { label: "Belum", cls: "bg-yellow-100 text-yellow-800" },
    missed: { label: "Terlepas", cls: "bg-red-100 text-red-800" },
  };
  const s = map[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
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

export default function AdminClientDetail() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id);

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: client, isLoading } = useGetClient(id, { query: { enabled: !!id, queryKey: getGetClientQueryKey(id) } });
  const { data: logs = [] } = useGetClientLogs(id, {}, { query: { enabled: !!id, queryKey: getGetClientLogsQueryKey(id, {}) } });
  const { data: schedule } = useGetClientSchedule(id, { query: { enabled: !!id, queryKey: getGetClientScheduleQueryKey(id) } });
  const { data: workers = [] } = useGetWorkers();
  const updateSchedule = useUpdateClientSchedule();
  const updateClient = useUpdateClient();

  const [scheduleForm, setScheduleForm] = useState({ medicationOption: "option1" });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "schedule" | "logs">("info");

  useEffect(() => {
    if (schedule) setScheduleForm({ medicationOption: schedule.medicationOption });
  }, [schedule]);

  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    updateSchedule.mutate(
      { id, data: { medicationOption: scheduleForm.medicationOption } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetClientScheduleQueryKey(id) });
          qc.invalidateQueries({ queryKey: getGetClientQueryKey(id) });
          toast({ title: "Jadual dikemaskini" });
          setSavingSchedule(false);
        },
        onError: () => {
          toast({ title: "Gagal kemaskini jadual", variant: "destructive" });
          setSavingSchedule(false);
        },
      }
    );
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="p-6">
          <div className="h-8 w-48 bg-muted rounded animate-pulse mb-4" />
          <div className="h-64 bg-muted rounded-xl animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (!client) {
    return (
      <AppShell>
        <div className="p-6 text-center text-muted-foreground">Klien tidak dijumpai</div>
      </AppShell>
    );
  }

  const workerName = workers.find(w => w.id === client.assignedWorkerId)?.name;

  return (
    <AppShell>
      <div className="p-6 max-w-4xl mx-auto">
        <Link href="/admin/clients">
          <a className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-5 transition-colors">
            <ArrowLeft size={16} />
            Kembali ke senarai klien
          </a>
        </Link>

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
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${client.isActive ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                {client.isActive ? "Aktif" : "Tidak aktif"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-1 border-b border-border mb-6">
          {[
            { id: "info", label: "Maklumat", icon: <User size={15} /> },
            { id: "schedule", label: "Jadual", icon: <Calendar size={15} /> },
            { id: "logs", label: "Log Penjagaan", icon: <ClipboardList size={15} /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "info" && (
          <div className="bg-card border border-card-border rounded-xl shadow-sm p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                { label: "No. IC", value: client.icNumber },
                { label: "Tarikh Lahir", value: client.dateOfBirth },
                { label: "Jantina", value: client.gender ? (client.gender === "lelaki" ? "Lelaki" : "Perempuan") : null },
                { label: "Nombor Bilik", value: client.roomNumber },
                { label: "Diagnosis", value: client.diagnosis },
                { label: "Pekerja Bertanggungjawab", value: workerName ?? client.assignedWorkerName },
                { label: "Jadual Ubatan", value: medOptions.find(m => m.value === client.medicationOption)?.label },
              ].map(item => (
                <div key={item.label}>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{item.label}</p>
                  <p className="text-sm text-foreground">{item.value ?? "—"}</p>
                </div>
              ))}
              {client.notes && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Nota</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{client.notes}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "schedule" && (
          <div className="bg-card border border-card-border rounded-xl shadow-sm p-6 space-y-6">
            <div>
              <h3 className="font-semibold text-foreground mb-4">Jadual Ubatan (MAR)</h3>
              <select
                value={scheduleForm.medicationOption}
                onChange={e => setScheduleForm(f => ({ ...f, medicationOption: e.target.value }))}
                className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {medOptions.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-3">ADL Reminder</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                {[
                  { time: "06:30", label: "Mandi + Solat Subuh" },
                  { time: "07:30", label: "Sarapan" },
                  { time: "08:00", label: "Senaman" },
                  { time: "09:00", label: "Aktiviti" },
                  { time: "12:00", label: "Makan Tengah Hari" },
                  { time: "14:00", label: "Solat Zohor" },
                  { time: "14:30", label: "Rehat" },
                  { time: "17:00", label: "Solat Asar" },
                  { time: "18:00", label: "Riadah" },
                  { time: "19:00", label: "Makan Malam + Ibadah" },
                  { time: "21:00", label: "Tidur" },
                ].map(a => (
                  <div key={a.time} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                    <span className="font-mono text-xs w-12 shrink-0">{a.time}</span>
                    <span>{a.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-3">A2PI (Setiap 2 jam)</h3>
              <p className="text-sm text-muted-foreground">Peringatan setiap 2 jam bermula jam 12 tengah malam.</p>
            </div>

            <button
              onClick={handleSaveSchedule}
              disabled={savingSchedule}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              <Save size={15} />
              Simpan Jadual
            </button>
          </div>
        )}

        {activeTab === "logs" && (
          <div className="bg-card border border-card-border rounded-xl shadow-sm overflow-hidden">
            {logs.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <ClipboardList size={36} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">Tiada log penjagaan</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {logs.slice(0, 50).map(log => (
                  <div key={log.id} className="px-5 py-3 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{log.activityLabel}</p>
                        <TypeBadge type={log.activityType} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(log.loggedAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        {log.notes && ` — ${log.notes}`}
                      </p>
                    </div>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
