import { useEffect, useState, useMemo } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetWorkers,
  useCreateWorker,
  useUpdateWorker,
  useDeleteWorker,
  getGetWorkersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Phone, Mail, User, CheckCircle, XCircle, Shield, Building2 } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL;

function authHeaders(): Record<string, string> {
  const auth = getAuth();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!auth) return headers;
  if (auth.username) headers["x-admin-username"] = auth.username;
  if (auth.workerId) headers["x-worker-id"] = String(auth.workerId);
  return headers;
}

interface Institution { id: number; name: string; code: string; }
interface AdminRegForm { institutionId: number | null; username: string; password: string; }
const emptyAdminForm: AdminRegForm = { institutionId: null, username: "", password: "" };

interface WorkerForm {
  name: string;
  email: string;
  phone: string;
  gender: string;
  role: "worker" | "nurse" | "supervisor";
}

const emptyForm: WorkerForm = { name: "", email: "", phone: "", gender: "", role: "worker" };

export default function AdminWorkers() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: workers = [], isLoading } = useGetWorkers();
  const createWorker = useCreateWorker();
  const updateWorker = useUpdateWorker();
  const deleteWorker = useDeleteWorker();

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<WorkerForm>(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const isSuperAdmin = auth?.role === "admin" && (auth as any)?.institutionId == null;
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [filterInstId, setFilterInstId] = useState<number | "all">("all");
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminForm, setAdminForm] = useState<AdminRegForm>(emptyAdminForm);
  const [registeringAdmin, setRegisteringAdmin] = useState(false);
  const [adminsByInst, setAdminsByInst] = useState<Record<number, boolean>>({});
  const [admins, setAdmins] = useState<Array<{ id: number; username: string; institutionId: number | null; isSuperAdmin: boolean; isActive: boolean }>>([]);
  const [adminsRefreshKey, setAdminsRefreshKey] = useState(0);
  const [adminEditId, setAdminEditId] = useState<number | null>(null);
  const [adminEditForm, setAdminEditForm] = useState<{ username: string; password: string }>({ username: "", password: "" });
  const [adminDeleteId, setAdminDeleteId] = useState<number | null>(null);

  const refreshAdmins = () => setAdminsRefreshKey(k => k + 1);

  useEffect(() => {
    if (auth?.role !== "admin") return;
    (async () => {
      try {
        const r = await fetch(`${BASE_URL}api/admins`, { headers: authHeaders() });
        if (!r.ok) return;
        setAdmins(await r.json());
      } catch { /* ignore */ }
    })();
  }, [auth?.role, registeringAdmin, adminsRefreshKey]);

  const handleToggleAdminActive = async (a: { id: number; isActive: boolean }) => {
    try {
      const r = await fetch(`${BASE_URL}api/admins/${a.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ isActive: !a.isActive }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { toast({ title: data.error ?? "Gagal kemaskini", variant: "destructive" }); return; }
      toast({ title: a.isActive ? "Pentadbir dinyahaktifkan" : "Pentadbir diaktifkan" });
      refreshAdmins();
    } catch { toast({ title: "Gagal kemaskini", variant: "destructive" }); }
  };

  const openAdminEdit = (a: { id: number; username: string }) => {
    setAdminEditId(a.id);
    setAdminEditForm({ username: a.username, password: "" });
  };

  const handleAdminEditSubmit = async () => {
    if (adminEditId == null) return;
    if (adminEditForm.username.trim().length < 3) {
      toast({ title: "Nama pengguna minimum 3 aksara", variant: "destructive" }); return;
    }
    try {
      const body: Record<string, unknown> = { username: adminEditForm.username.trim() };
      if (adminEditForm.password) body.password = adminEditForm.password;
      const r = await fetch(`${BASE_URL}api/admins/${adminEditId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { toast({ title: data.error ?? "Gagal kemaskini", variant: "destructive" }); return; }
      toast({ title: "Pentadbir dikemaskini" });
      setAdminEditId(null);
      refreshAdmins();
    } catch { toast({ title: "Gagal kemaskini", variant: "destructive" }); }
  };

  const handleAdminDelete = async () => {
    if (adminDeleteId == null) return;
    try {
      const r = await fetch(`${BASE_URL}api/admins/${adminDeleteId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { toast({ title: data.error ?? "Gagal padam", variant: "destructive" }); return; }
      toast({ title: "Pentadbir dipadam" });
      // also refresh institution admin presence
      const inst = admins.find(a => a.id === adminDeleteId)?.institutionId;
      if (inst != null) setAdminsByInst(s => ({ ...s, [inst]: false }));
      setAdminDeleteId(null);
      refreshAdmins();
    } catch { toast({ title: "Gagal padam", variant: "destructive" }); }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}api/institutions`, { headers: authHeaders() });
        if (!res.ok) return;
        const list: Institution[] = await res.json();
        setInstitutions(list);
        const stats = await Promise.all(list.map(async i => {
          const r = await fetch(`${BASE_URL}api/institutions/${i.id}/stats`, { headers: authHeaders() });
          if (!r.ok) return [i.id, false] as const;
          const j = await r.json();
          return [i.id, (j.adminCount ?? 0) > 0] as const;
        }));
        setAdminsByInst(Object.fromEntries(stats));
      } catch { /* ignore */ }
    })();
  }, [isSuperAdmin]);

  const filteredWorkers = useMemo(() => {
    if (!isSuperAdmin || filterInstId === "all") return workers;
    return workers.filter(w => (w as any).institutionId === filterInstId);
  }, [workers, filterInstId, isSuperAdmin]);

  const filteredAdmins = useMemo(() => {
    if (!isSuperAdmin || filterInstId === "all") return admins;
    return admins.filter(a => a.institutionId === filterInstId);
  }, [admins, filterInstId, isSuperAdmin]);

  const instNameById = useMemo(() => {
    const m = new Map<number, string>();
    institutions.forEach(i => m.set(i.id, i.name));
    return m;
  }, [institutions]);

  const adminEligibleInstitutions = useMemo(() => {
    if (filterInstId === "all") return institutions.filter(i => !adminsByInst[i.id]);
    return institutions.filter(i => i.id === filterInstId && !adminsByInst[i.id]);
  }, [institutions, filterInstId, adminsByInst]);

  const openRegisterAdmin = () => {
    const preselect = filterInstId !== "all" ? (filterInstId as number) : (adminEligibleInstitutions[0]?.id ?? null);
    setAdminForm({ ...emptyAdminForm, institutionId: preselect });
    setShowAdminModal(true);
  };

  const handleRegisterAdmin = async () => {
    if (!adminForm.institutionId) {
      toast({ title: "Sila pilih institusi", variant: "destructive" }); return;
    }
    if (adminForm.username.trim().length < 3) {
      toast({ title: "Nama pengguna minimum 3 aksara", variant: "destructive" }); return;
    }
    if (adminForm.password.length < 6) {
      toast({ title: "Kata laluan minimum 6 aksara", variant: "destructive" }); return;
    }
    const inst = institutions.find(i => i.id === adminForm.institutionId);
    if (!inst) return;
    setRegisteringAdmin(true);
    try {
      const res = await fetch(`${BASE_URL}api/auth/register-admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionCode: inst.code,
          username: adminForm.username.trim(),
          password: adminForm.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.error ?? "Gagal daftar pentadbir", variant: "destructive" });
        return;
      }
      setAdminsByInst(s => ({ ...s, [inst.id]: true }));
      setShowAdminModal(false);
      toast({ title: `Pentadbir untuk ${inst.name} berjaya didaftarkan` });
    } finally {
      setRegisteringAdmin(false);
    }
  };

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (w: typeof workers[0]) => {
    setEditId(w.id);
    setForm({ name: w.name, email: w.email, phone: w.phone ?? "", gender: w.gender ?? "", role: w.role as WorkerForm["role"] });
    setShowModal(true);
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: getGetWorkersQueryKey() });

  const handleSubmit = () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast({ title: "Nama dan e-mel diperlukan", variant: "destructive" });
      return;
    }
    if (editId != null) {
      updateWorker.mutate(
        { id: editId, data: { name: form.name, email: form.email, phone: form.phone || null, gender: form.gender || null, role: form.role } },
        {
          onSuccess: () => { invalidate(); setShowModal(false); toast({ title: "Pekerja dikemaskini" }); },
          onError: (error: any) => toast({ title: error?.message ?? "Gagal kemaskini", variant: "destructive" }),
        }
      );
    } else {
      createWorker.mutate(
        { data: { name: form.name, email: form.email, phone: form.phone || null, gender: form.gender || null, role: form.role } },
        {
          onSuccess: () => { invalidate(); setShowModal(false); toast({ title: "Pekerja ditambah" }); },
          onError: (error: any) => toast({ title: error?.message ?? "Gagal tambah", variant: "destructive" }),
        }
      );
    }
  };

  const handleDelete = (id: number) => {
    deleteWorker.mutate({ id }, {
      onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Pekerja dipadam" }); },
      onError: () => toast({ title: "Gagal padam", variant: "destructive" }),
    });
  };

  const handleToggleActive = (w: typeof workers[0]) => {
    updateWorker.mutate(
      { id: w.id, data: { isActive: !w.isActive } },
      { onSuccess: () => invalidate() }
    );
  };

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Pengurusan Pekerja</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {filteredAdmins.length} pentadbir · {filteredWorkers.length} pekerja{isSuperAdmin && filterInstId !== "all" ? ` di ${instNameById.get(filterInstId as number) ?? ""}` : " berdaftar"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isSuperAdmin && (
              <button
                onClick={openRegisterAdmin}
                disabled={adminEligibleInstitutions.length === 0}
                className="flex items-center gap-2 bg-card border border-[#54b620] text-[#54b620] px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-[#54b620]/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                title={adminEligibleInstitutions.length === 0 ? "Semua institusi sudah ada pentadbir" : "Daftar pentadbir baru"}
              >
                <Shield size={16} /> Daftar Pentadbir
              </button>
            )}
            <button
              onClick={openCreate}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
            >
              <Plus size={16} />
              Tambah Pekerja
            </button>
          </div>
        </div>

        {isSuperAdmin && institutions.length > 0 && (
          <div className="mb-4 flex items-center gap-2 flex-wrap">
            <Building2 size={14} className="text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Tapis institusi:</span>
            <select
              value={filterInstId === "all" ? "all" : String(filterInstId)}
              onChange={e => setFilterInstId(e.target.value === "all" ? "all" : Number(e.target.value))}
              className="border border-input rounded-lg px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">Semua institusi</option>
              {institutions.map(i => (
                <option key={i.id} value={i.id}>
                  {i.name}{adminsByInst[i.id] ? " ✓ ada pentadbir" : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 bg-muted rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredWorkers.length === 0 && filteredAdmins.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <User size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">Tiada pekerja</p>
            <p className="text-sm mt-1">{isSuperAdmin && filterInstId !== "all" ? "Tiada pekerja untuk institusi ini" : "Tambah pekerja pertama anda"}</p>
          </div>
        ) : (
          <div className="bg-card border border-card-border rounded-xl shadow-sm overflow-hidden">
            <div className="divide-y divide-border">
              {filteredAdmins.map(a => (
                <div key={`admin-${a.id}`} className="flex items-center gap-4 px-5 py-4 bg-[#54b620]/5">
                  <div className="w-10 h-10 bg-[#54b620]/15 rounded-full flex items-center justify-center shrink-0">
                    <Shield size={16} className="text-[#54b620]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-foreground">{a.username}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${a.isActive ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        {a.isActive ? "Aktif" : "Tidak aktif"}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-[#54b620]/15 text-[#54b620]">
                        {a.isSuperAdmin ? "Pentadbir Utama" : "Pentadbir"}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 flex-wrap">
                      {isSuperAdmin && a.institutionId != null && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Building2 size={11} /> {instNameById.get(a.institutionId) ?? `#${a.institutionId}`}
                        </span>
                      )}
                      {a.isSuperAdmin && (
                        <span className="text-xs text-muted-foreground">Akses semua institusi</span>
                      )}
                    </div>
                  </div>
                  {isSuperAdmin && !a.isSuperAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleToggleAdminActive(a)}
                        className="p-2 rounded-lg hover:bg-muted transition-colors"
                        title={a.isActive ? "Nyahaktifkan" : "Aktifkan"}
                      >
                        {a.isActive ? <XCircle size={16} className="text-muted-foreground" /> : <CheckCircle size={16} className="text-green-600" />}
                      </button>
                      <button onClick={() => openAdminEdit(a)} className="p-2 rounded-lg hover:bg-muted transition-colors" title="Kemaskini">
                        <Pencil size={15} className="text-muted-foreground" />
                      </button>
                      <button onClick={() => setAdminDeleteId(a.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors" title="Padam">
                        <Trash2 size={15} className="text-destructive" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {filteredWorkers.map(w => (
                <div key={w.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-primary font-semibold text-sm">{w.name[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-foreground">{w.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${w.isActive ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        {w.isActive ? "Aktif" : "Tidak aktif"}
                      </span>
                      <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full capitalize">{w.role}</span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Mail size={11} /> {w.email}
                      </span>
                      {w.phone && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Phone size={11} /> {w.phone}
                        </span>
                      )}
                      {isSuperAdmin && (w as any).institutionId != null && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Building2 size={11} /> {instNameById.get((w as any).institutionId) ?? `#${(w as any).institutionId}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleActive(w)}
                      className="p-2 rounded-lg hover:bg-muted transition-colors"
                      title={w.isActive ? "Nyahaktifkan" : "Aktifkan"}
                    >
                      {w.isActive ? <XCircle size={16} className="text-muted-foreground" /> : <CheckCircle size={16} className="text-green-600" />}
                    </button>
                    <button onClick={() => openEdit(w)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                      <Pencil size={15} className="text-muted-foreground" />
                    </button>
                    <button onClick={() => setDeleteConfirm(w.id)} className="p-2 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 size={15} className="text-destructive" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-xl border border-card-border w-full max-w-md flex flex-col max-h-[95vh] sm:max-h-[90vh]">
              <div className="px-6 pt-5 pb-3 border-b border-border shrink-0 flex items-center justify-between">
                <h2 className="text-lg font-semibold">{editId ? "Kemaskini Pekerja" : "Tambah Pekerja"}</h2>
                <button onClick={() => setShowModal(false)} className="text-muted-foreground hover:text-foreground text-2xl leading-none px-2 -mr-2" aria-label="Tutup">×</button>
              </div>
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nama</label>
                  <input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Nama penuh"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">E-mel</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="email@contoh.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Telefon</label>
                  <input
                    value={form.phone}
                    onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="01X-XXXXXXX (pilihan)"
                  />
                </div>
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
                  <label className="block text-sm font-medium mb-1.5">Peranan</label>
                  <select
                    value={form.role}
                    onChange={e => setForm(f => ({ ...f, role: e.target.value as WorkerForm["role"] }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="worker">Pekerja Penjagaan</option>
                    <option value="nurse">Jururawat</option>
                    <option value="supervisor">Penyelia</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0 bg-card sm:rounded-b-2xl" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={createWorker.isPending || updateWorker.isPending}
                  className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {editId ? "Kemaskini" : "Tambah"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Register admin modal */}
        {showAdminModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-xl border border-card-border w-full max-w-md flex flex-col max-h-[95vh]">
              <div className="px-6 pt-5 pb-3 border-b border-border flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2"><Shield size={18} className="text-[#54b620]" /> Daftar Pentadbir</h2>
                <button onClick={() => setShowAdminModal(false)} className="text-muted-foreground hover:text-foreground text-2xl leading-none px-2 -mr-2">×</button>
              </div>
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
                <p className="text-xs text-muted-foreground">
                  Setiap institusi hanya boleh ada satu pentadbir. Pentadbir baru akan dapat akses penuh kepada institusi yang dipilih sahaja.
                </p>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Institusi</label>
                  <select
                    value={adminForm.institutionId ? String(adminForm.institutionId) : ""}
                    onChange={e => setAdminForm(f => ({ ...f, institutionId: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Pilih institusi --</option>
                    {adminEligibleInstitutions.map(i => (
                      <option key={i.id} value={i.id}>{i.name}</option>
                    ))}
                  </select>
                  {adminEligibleInstitutions.length === 0 && (
                    <p className="text-xs text-destructive mt-1">Semua institusi sudah ada pentadbir.</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nama pengguna</label>
                  <input
                    value={adminForm.username}
                    onChange={e => setAdminForm(f => ({ ...f, username: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="cth: admin_kemumin"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Kata laluan</label>
                  <input
                    type="password"
                    value={adminForm.password}
                    onChange={e => setAdminForm(f => ({ ...f, password: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Minimum 6 aksara"
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-border bg-card sm:rounded-b-2xl" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <button onClick={() => setShowAdminModal(false)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button
                  onClick={handleRegisterAdmin}
                  disabled={registeringAdmin || adminEligibleInstitutions.length === 0}
                  className="flex-1 bg-[#54b620] text-white rounded-lg py-2.5 text-sm font-medium hover:bg-[#4aa31c] disabled:opacity-50"
                >
                  {registeringAdmin ? "Mendaftar..." : "Daftar Pentadbir"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit admin modal */}
        {adminEditId != null && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <div className="bg-card sm:rounded-2xl rounded-t-2xl shadow-xl border border-card-border w-full max-w-md flex flex-col max-h-[95vh]">
              <div className="px-6 pt-5 pb-3 border-b border-border flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2"><Shield size={18} className="text-[#54b620]" /> Kemaskini Pentadbir</h2>
                <button onClick={() => setAdminEditId(null)} className="text-muted-foreground hover:text-foreground text-2xl leading-none px-2 -mr-2">×</button>
              </div>
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Nama pengguna</label>
                  <input
                    value={adminEditForm.username}
                    onChange={e => setAdminEditForm(f => ({ ...f, username: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Kata laluan baru</label>
                  <input
                    type="password"
                    value={adminEditForm.password}
                    onChange={e => setAdminEditForm(f => ({ ...f, password: e.target.value }))}
                    className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Kosongkan jika tidak mahu tukar"
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-border bg-card sm:rounded-b-2xl" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <button onClick={() => setAdminEditId(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button onClick={handleAdminEditSubmit} className="flex-1 bg-[#54b620] text-white rounded-lg py-2.5 text-sm font-medium hover:bg-[#4aa31c]">
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete admin confirm */}
        {adminDeleteId != null && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-xl border border-card-border w-full max-w-sm p-6 text-center">
              <Shield size={36} className="text-destructive mx-auto mb-3" />
              <h2 className="font-semibold text-lg mb-2">Padam Pentadbir?</h2>
              <p className="text-sm text-muted-foreground mb-6">Akaun pentadbir ini akan dipadam terus. Institusi boleh didaftarkan semula dengan pentadbir baru.</p>
              <div className="flex gap-3">
                <button onClick={() => setAdminDeleteId(null)} className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted">Batal</button>
                <button onClick={handleAdminDelete} className="flex-1 bg-destructive text-destructive-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-destructive/90">Padam</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirm */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl shadow-xl border border-card-border w-full max-w-sm p-6 text-center">
              <Trash2 size={36} className="text-destructive mx-auto mb-3" />
              <h2 className="font-semibold text-lg mb-2">Padam Pekerja?</h2>
              <p className="text-sm text-muted-foreground mb-6">Tindakan ini tidak boleh dibatalkan.</p>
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
