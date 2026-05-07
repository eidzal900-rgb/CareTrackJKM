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
  useGetCustomTasks,
  useCreateCustomTask,
  useUpdateCustomTask,
  useDeleteCustomTask,
  getGetClientQueryKey,
  getGetClientLogsQueryKey,
  getGetClientScheduleQueryKey,
  getGetCustomTasksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, User, ClipboardList, Calendar, Save, ListChecks,
  Plus, Pencil, Trash2, Stethoscope,
} from "lucide-react";

const medOptions = [
  { value: "option1", label: "Pilihan 1 — 8:00 pagi sahaja" },
  { value: "option2", label: "Pilihan 2 — 8:00 pagi & 8:00 malam" },
  { value: "option3", label: "Pilihan 3 — 7:00 pagi, 3:00 ptg, 11:00 malam" },
];

const presetTimes: Record<string, { time: string; label: string }[]> = {
  option1: [{ time: "08:00", label: "Ubat Pagi" }],
  option2: [{ time: "08:00", label: "Ubat Pagi" }, { time: "20:00", label: "Ubat Malam" }],
  option3: [{ time: "07:00", label: "Ubat Pagi" }, { time: "15:00", label: "Ubat Petang" }, { time: "23:00", label: "Ubat Malam" }],
};

const taskTypes = [
  { value: "custom", label: "Lain-lain" },
  { value: "adl", label: "ADL" },
  { value: "medication", label: "Ubatan" },
  { value: "therapy", label: "Terapi" },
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
    custom: { label: "Tambahan", cls: "bg-teal-100 text-teal-700" },
    therapy: { label: "Terapi", cls: "bg-pink-100 text-pink-700" },
  };
  const s = map[type] ?? { label: type, cls: "bg-muted text-muted-foreground" };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>;
}

interface TaskForm {
  label: string;
  scheduledTime: string;
  taskType: string;
  assignedWorkerId: string;
}

const emptyTaskForm: TaskForm = { label: "", scheduledTime: "08:00", taskType: "custom", assignedWorkerId: "" };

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
  const { data: customTasks = [] } = useGetCustomTasks(id, { query: { enabled: !!id, queryKey: getGetCustomTasksQueryKey(id) } });
  const updateSchedule = useUpdateClientSchedule();
  const createTask = useCreateCustomTask();
  const updateTask = useUpdateCustomTask();
  const deleteTask = useDeleteCustomTask();

  const [scheduleForm, setScheduleForm] = useState<{ medicationOption: string; medicationTimes: { time: string; label: string }[] }>({ medicationOption: "option1", medicationTimes: [] });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "schedule" | "tasks" | "logs">("info");
  const [taskModal, setTaskModal] = useState(false);
  const [editTaskId, setEditTaskId] = useState<number | null>(null);
  const [taskForm, setTaskForm] = useState<TaskForm>(emptyTaskForm);
  const [deleteTaskId, setDeleteTaskId] = useState<number | null>(null);

  useEffect(() => {
    if (schedule) {
      const custom = (schedule as { medicationTimes?: { time: string; label: string }[] | null }).medicationTimes;
      const times = custom && custom.length > 0
        ? custom
        : (presetTimes[schedule.medicationOption] ?? presetTimes.option1);
      setScheduleForm({ medicationOption: schedule.medicationOption, medicationTimes: times.map(t => ({ ...t })) });
    }
  }, [schedule]);

  const activeWorkers = workers.filter(w => w.isActive);

  const handleSaveSchedule = () => {
    setSavingSchedule(true);
    const cleaned = scheduleForm.medicationTimes
      .map(m => ({ time: m.time.trim(), label: m.label.trim() || "Ubat" }))
      .filter(m => /^\d{2}:\d{2}$/.test(m.time))
      .sort((a, b) => a.time.localeCompare(b.time));
    updateSchedule.mutate(
      { id, data: { medicationOption: scheduleForm.medicationOption, medicationTimes: cleaned } as any },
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

  const openCreateTask = () => {
    setEditTaskId(null);
    setTaskForm(emptyTaskForm);
    setTaskModal(true);
  };

  const openEditTask = (t: typeof customTasks[0]) => {
    setEditTaskId(t.id);
    setTaskForm({
      label: t.label,
      scheduledTime: t.scheduledTime,
      taskType: t.taskType,
      assignedWorkerId: t.assignedWorkerId ? String(t.assignedWorkerId) : "",
    });
    setTaskModal(true);
  };

  const handleSaveTask = () => {
    if (!taskForm.label.trim()) {
      toast({ title: "Nama tugasan diperlukan", variant: "destructive" });
      return;
    }
    const data = {
      label: taskForm.label,
      scheduledTime: taskForm.scheduledTime,
      taskType: taskForm.taskType,
      assignedWorkerId: taskForm.assignedWorkerId ? parseInt(taskForm.assignedWorkerId) : null,
    };
    const onDone = () => {
      qc.invalidateQueries({ queryKey: getGetCustomTasksQueryKey(id) });
      setTaskModal(false);
      toast({ title: editTaskId ? "Tugasan dikemaskini" : "Tugasan ditambah" });
    };
    if (editTaskId != null) {
      updateTask.mutate({ taskId: editTaskId, data }, {
        onSuccess: onDone,
        onError: () => toast({ title: "Gagal kemaskini tugasan", variant: "destructive" }),
      });
    } else {
      createTask.mutate({ id, data }, {
        onSuccess: onDone,
        onError: () => toast({ title: "Gagal tambah tugasan", variant: "destructive" }),
      });
    }
  };

  const handleDeleteTask = (taskId: number) => {
    deleteTask.mutate({ taskId }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetCustomTasksQueryKey(id) });
        setDeleteTaskId(null);
        toast({ title: "Tugasan dipadam" });
      },
      onError: () => toast({ title: "Gagal padam tugasan", variant: "destructive" }),
    });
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

        <div className="flex gap-1 border-b border-border mb-6 overflow-x-auto">
          {[
            { id: "info", label: "Maklumat", icon: <User size={15} /> },
            { id: "schedule", label: "Jadual Asas", icon: <Calendar size={15} /> },
            { id: "tasks", label: `Tugasan Tambahan (${customTasks.length})`, icon: <ListChecks size={15} /> },
            { id: "logs", label: "Log Penjagaan", icon: <ClipboardList size={15} /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px whitespace-nowrap border-primary text-primary pt-[10px] pb-[10px]"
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
                { label: "Pekerja Penjagaan", value: client.assignedWorkerName ?? "Ikut jantina jika belum ditetapkan" },
                { label: "Jururawat (Ubatan)", value: client.assignedNurseName ?? "Ikut jantina jika belum ditetapkan", icon: <Stethoscope size={13} className="text-purple-600" /> },
                { label: "Jadual Ubatan", value: medOptions.find(m => m.value === client.medicationOption)?.label },
              ].map(item => (
                <div key={item.label}>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1 flex items-center gap-1">
                    {item.icon}
                    {item.label}
                  </p>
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
              <h3 className="font-semibold text-foreground mb-2">Jadual Ubatan (MAR)</h3>
              <p className="text-xs text-muted-foreground mb-3">Tetapkan waktu ubatan tersuai untuk klien ini. Anda boleh tambah atau ubah waktu mengikut keperluan.</p>
              <div className="mb-4 rounded-lg bg-muted/40 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-2">Cara guna:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Buka mana-mana klien → tab Jadual Asas</li>
                  <li>Edit waktu/label, atau tambah/buang baris</li>
                  <li>Klik Simpan Jadual — waktu lama digantikan terus</li>
                  <li>Penggera akan ikut waktu baru pada gilirannya (server semak setiap 15 saat)</li>
                </ul>
              </div>
              <div className="space-y-2">
                {scheduleForm.medicationTimes.length === 0 && (
                  <p className="text-sm text-muted-foreground italic py-2">Tiada waktu ubatan ditetapkan. Tambah waktu di bawah.</p>
                )}
                {scheduleForm.medicationTimes.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="time"
                      value={m.time}
                      onChange={e => setScheduleForm(f => ({
                        ...f,
                        medicationTimes: f.medicationTimes.map((x, i) => i === idx ? { ...x, time: e.target.value } : x),
                      }))}
                      className="border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring w-32 shrink-0"
                    />
                    <input
                      type="text"
                      value={m.label}
                      onChange={e => setScheduleForm(f => ({
                        ...f,
                        medicationTimes: f.medicationTimes.map((x, i) => i === idx ? { ...x, label: e.target.value } : x),
                      }))}
                      placeholder="Label (cth: Ubat Pagi)"
                      className="flex-1 border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <button
                      onClick={() => setScheduleForm(f => ({
                        ...f,
                        medicationTimes: f.medicationTimes.filter((_, i) => i !== idx),
                      }))}
                      className="p-2 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                      title="Buang"
                    >
                      <Trash2 size={15} className="text-destructive" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => setScheduleForm(f => ({
                    ...f,
                    medicationTimes: [...f.medicationTimes, { time: "08:00", label: "Ubat" }],
                  }))}
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline mt-2"
                >
                  <Plus size={14} /> Tambah waktu ubatan
                </button>
              </div>
              <div className="mt-4 pt-4 border-t border-border/60">
                <p className="text-xs font-medium text-muted-foreground mb-2">Atau guna pilihan tersedia:</p>
                <div className="flex flex-wrap gap-2">
                  {medOptions.map(m => (
                    <button
                      key={m.value}
                      onClick={() => setScheduleForm({
                        medicationOption: m.value,
                        medicationTimes: presetTimes[m.value].map(t => ({ ...t })),
                      })}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        scheduleForm.medicationOption === m.value
                          ? "bg-primary/10 border-primary text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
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

        {activeTab === "tasks" && (
          <div className="bg-card border border-card-border rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-foreground">Tugasan Tambahan</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Tugasan khas untuk klien ini, di luar jadual asas</p>
              </div>
              <button
                onClick={openCreateTask}
                className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm font-medium hover:bg-primary/90"
              >
                <Plus size={15} />
                Tambah
              </button>
            </div>
            {customTasks.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <ListChecks size={36} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">Tiada tugasan tambahan</p>
                <p className="text-sm mt-1">Tambah tugasan khas seperti terapi, suntikan, dll.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {customTasks.map(t => (
                  <div key={t.id} className="px-5 py-3 flex items-center gap-3">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0">{t.scheduledTime}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{t.label}</p>
                        <TypeBadge type={t.taskType} />
                        {!t.isActive && <span className="text-xs text-muted-foreground">(tidak aktif)</span>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t.assignedWorkerName ? `Ditugaskan: ${t.assignedWorkerName}` : "Auto: pekerja klien"}
                      </p>
                    </div>
                    <button onClick={() => openEditTask(t)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                      <Pencil size={14} className="text-muted-foreground" />
                    </button>
                    <button onClick={() => setDeleteTaskId(t.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 size={14} className="text-destructive" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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

        {taskModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-xl border border-card-border w-full max-w-md flex flex-col max-h-[95vh] sm:max-h-[90vh]">
              <div className="px-6 pt-5 pb-3 border-b border-border shrink-0 flex items-center justify-between">
                <h2 className="text-lg font-semibold">{editTaskId ? "Kemaskini Tugasan" : "Tambah Tugasan"}</h2>
                <button onClick={() => setTaskModal(false)} className="text-muted-foreground hover:text-foreground text-2xl leading-none px-2 -mr-2" aria-label="Tutup">×</button>
              </div>
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nama Tugasan *</label>
                  <input
                    value={taskForm.label}
                    onChange={e => setTaskForm(f => ({ ...f, label: e.target.value }))}
                    placeholder="Contoh: Suntikan Insulin"
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Masa</label>
                    <input
                      type="time"
                      value={taskForm.scheduledTime}
                      onChange={e => setTaskForm(f => ({ ...f, scheduledTime: e.target.value }))}
                      className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Kategori</label>
                    <select
                      value={taskForm.taskType}
                      onChange={e => setTaskForm(f => ({ ...f, taskType: e.target.value }))}
                      className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {taskTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Pekerja Bertanggungjawab</label>
                  <select
                    value={taskForm.assignedWorkerId}
                    onChange={e => setTaskForm(f => ({ ...f, assignedWorkerId: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Auto: ikut penugasan klien --</option>
                    {activeWorkers.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.role === "nurse" ? "Jururawat" : "Pekerja"})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Auto: tugasan ubatan → jururawat klien, lain-lain → pekerja klien
                  </p>
                </div>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0 bg-card sm:rounded-b-2xl" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <button onClick={() => setTaskModal(false)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button
                  onClick={handleSaveTask}
                  disabled={createTask.isPending || updateTask.isPending}
                  className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                >
                  {editTaskId ? "Kemaskini" : "Tambah"}
                </button>
              </div>
            </div>
          </div>
        )}

        {deleteTaskId && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-xl border border-card-border w-full max-w-sm p-6 text-center">
              <Trash2 size={36} className="text-destructive mx-auto mb-3" />
              <h2 className="font-semibold text-lg mb-2">Padam Tugasan?</h2>
              <p className="text-sm text-muted-foreground mb-6">Tindakan ini tidak boleh diundur.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteTaskId(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button onClick={() => handleDeleteTask(deleteTaskId)} className="flex-1 bg-destructive text-destructive-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-destructive/90">Padam</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
