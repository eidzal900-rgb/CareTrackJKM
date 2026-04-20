import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetClients,
  useGetWorkers,
  useCreateClient,
  useUpdateClient,
  useDeleteClient,
  getGetClientsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Users, ChevronRight } from "lucide-react";

interface ClientForm {
  name: string;
  icNumber: string;
  dateOfBirth: string;
  gender: string;
  diagnosis: string;
  roomNumber: string;
  assignedWorkerId: string;
  medicationOption: string;
  notes: string;
}

const emptyForm: ClientForm = {
  name: "", icNumber: "", dateOfBirth: "", gender: "", diagnosis: "",
  roomNumber: "", assignedWorkerId: "", medicationOption: "option1", notes: "",
};

const medOptions = [
  { value: "option1", label: "Pilihan 1 — 8:00 pagi sahaja" },
  { value: "option2", label: "Pilihan 2 — 8:00 pagi & 8:00 malam" },
  { value: "option3", label: "Pilihan 3 — 7:00 pagi, 3:00 ptg, 11:00 malam" },
];

export default function AdminClients() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: clients = [], isLoading } = useGetClients();
  const { data: workers = [] } = useGetWorkers();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const deleteClient = useDeleteClient();

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<ClientForm>(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const activeWorkers = workers.filter(w => w.isActive);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (c: typeof clients[0]) => {
    setEditId(c.id);
    setForm({
      name: c.name,
      icNumber: c.icNumber ?? "",
      dateOfBirth: c.dateOfBirth ?? "",
      gender: c.gender ?? "",
      diagnosis: c.diagnosis ?? "",
      roomNumber: c.roomNumber ?? "",
      assignedWorkerId: c.assignedWorkerId ? String(c.assignedWorkerId) : "",
      medicationOption: c.medicationOption,
      notes: c.notes ?? "",
    });
    setShowModal(true);
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: getGetClientsQueryKey() });

  const handleSubmit = () => {
    if (!form.name.trim()) {
      toast({ title: "Nama klien diperlukan", variant: "destructive" });
      return;
    }
    const data = {
      name: form.name,
      icNumber: form.icNumber || null,
      dateOfBirth: form.dateOfBirth || null,
      gender: form.gender || null,
      diagnosis: form.diagnosis || null,
      roomNumber: form.roomNumber || null,
      assignedWorkerId: form.assignedWorkerId ? parseInt(form.assignedWorkerId) : null,
      medicationOption: form.medicationOption,
      notes: form.notes || null,
    };
    if (editId != null) {
      updateClient.mutate({ id: editId, data }, {
        onSuccess: () => { invalidate(); setShowModal(false); toast({ title: "Klien dikemaskini" }); },
        onError: () => toast({ title: "Gagal kemaskini", variant: "destructive" }),
      });
    } else {
      createClient.mutate({ data }, {
        onSuccess: () => { invalidate(); setShowModal(false); toast({ title: "Klien ditambah" }); },
        onError: () => toast({ title: "Gagal tambah", variant: "destructive" }),
      });
    }
  };

  const handleDelete = (id: number) => {
    deleteClient.mutate({ id }, {
      onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Klien dipadam" }); },
      onError: () => toast({ title: "Gagal padam", variant: "destructive" }),
    });
  };

  const med = (opt: string) => medOptions.find(m => m.value === opt)?.label ?? opt;

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Pengurusan Klien</h1>
            <p className="text-muted-foreground text-sm mt-0.5">{clients.length} klien berdaftar</p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus size={16} />
            Tambah Klien
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />)}
          </div>
        ) : clients.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Users size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">Tiada klien</p>
            <p className="text-sm mt-1">Tambah klien pertama anda</p>
          </div>
        ) : (
          <div className="bg-card border border-card-border rounded-xl shadow-sm overflow-hidden">
            <div className="divide-y divide-border">
              {clients.map(c => (
                <div key={c.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="w-10 h-10 bg-accent/15 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-accent font-semibold text-sm">{c.name[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-foreground">{c.name}</p>
                      {c.roomNumber && (
                        <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">Bilik {c.roomNumber}</span>
                      )}
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.isActive ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        {c.isActive ? "Aktif" : "Tidak aktif"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 mt-1">
                      {c.diagnosis && (
                        <span className="text-xs text-muted-foreground">{c.diagnosis}</span>
                      )}
                      {c.assignedWorkerName && (
                        <span className="text-xs text-muted-foreground">Pekerja: {c.assignedWorkerName}</span>
                      )}
                      <span className="text-xs text-muted-foreground">Ubat: {med(c.medicationOption)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(c)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                      <Pencil size={15} className="text-muted-foreground" />
                    </button>
                    <button onClick={() => setDeleteConfirm(c.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 size={15} className="text-destructive" />
                    </button>
                    <Link href={`/admin/clients/${c.id}`}>
                      <a className="p-2 rounded-lg hover:bg-muted transition-colors">
                        <ChevronRight size={15} className="text-muted-foreground" />
                      </a>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overflow-auto">
            <div className="bg-card rounded-2xl shadow-xl border border-card-border w-full max-w-md p-6 my-4">
              <h2 className="text-lg font-semibold mb-5">{editId ? "Kemaskini Klien" : "Tambah Klien"}</h2>
              <div className="space-y-4">
                {[
                  { label: "Nama Penuh", key: "name", placeholder: "Nama klien", required: true },
                  { label: "No. IC", key: "icNumber", placeholder: "XXXXXX-XX-XXXX" },
                  { label: "Tarikh Lahir", key: "dateOfBirth", placeholder: "YYYY-MM-DD" },
                  { label: "Nombor Bilik", key: "roomNumber", placeholder: "Contoh: A01" },
                  { label: "Diagnosis", key: "diagnosis", placeholder: "Diagnosis / Kondisi" },
                ].map(field => (
                  <div key={field.key}>
                    <label className="block text-sm font-medium mb-1.5">{field.label}{field.required && " *"}</label>
                    <input
                      value={(form as unknown as Record<string, string>)[field.key]}
                      onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium mb-1.5">Jantina</label>
                  <select
                    value={form.gender}
                    onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Pilih jantina --</option>
                    <option value="lelaki">Lelaki</option>
                    <option value="perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Pekerja Bertanggungjawab</label>
                  <select
                    value={form.assignedWorkerId}
                    onChange={e => setForm(f => ({ ...f, assignedWorkerId: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Tiada penugasan --</option>
                    {activeWorkers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Jadual Ubatan (MAR)</label>
                  <select
                    value={form.medicationOption}
                    onChange={e => setForm(f => ({ ...f, medicationOption: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {medOptions.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nota</label>
                  <textarea
                    value={form.notes}
                    onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    rows={3}
                    placeholder="Nota tambahan (pilihan)"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowModal(false)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted transition-colors">Batal</button>
                <button onClick={handleSubmit} disabled={createClient.isPending || updateClient.isPending} className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
                  {editId ? "Kemaskini" : "Tambah"}
                </button>
              </div>
            </div>
          </div>
        )}

        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-xl border border-card-border w-full max-w-sm p-6 text-center">
              <Trash2 size={36} className="text-destructive mx-auto mb-3" />
              <h2 className="font-semibold text-lg mb-2">Padam Klien?</h2>
              <p className="text-sm text-muted-foreground mb-6">Semua log penjagaan klien ini akan dikekalkan.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 bg-destructive text-destructive-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-destructive/90">Padam</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
