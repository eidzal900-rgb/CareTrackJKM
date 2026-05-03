import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import { Building2, Plus, Trash2, Copy, Check, Link as LinkIcon, Users, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Institution {
  id: number;
  name: string;
  code: string;
  createdAt?: string;
}

const BASE_URL = import.meta.env.BASE_URL;

function authHeaders(): Record<string, string> {
  const auth = getAuth();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!auth) return headers;
  if (auth.workerId) headers["x-worker-id"] = String(auth.workerId);
  if (auth.username) headers["x-admin-username"] = auth.username;
  return headers;
}

export default function AdminInstitutionsPage() {
  const [, navigate] = useLocation();
  const auth = getAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Institution[]>([]);
  const [counts, setCounts] = useState<Record<number, { workers: number; admins: number }>>({});
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!auth || auth.role !== "admin") {
      navigate("/login");
    }
  }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}api/institutions`);
      const data = await res.json();
      setItems(data);
      // Fetch counts in parallel
      const entries = await Promise.all(
        data.map(async (inst: Institution) => {
          try {
            const r = await fetch(`${BASE_URL}api/institutions/${inst.id}/stats`, { headers: authHeaders() });
            if (!r.ok) return [inst.id, { workers: 0, admins: 0 }] as const;
            const j = await r.json();
            return [inst.id, { workers: (j.workerCount as number) ?? 0, admins: (j.adminCount as number) ?? 0 }] as const;
          } catch {
            return [inst.id, { workers: 0, admins: 0 }] as const;
          }
        }),
      );
      setCounts(Object.fromEntries(entries));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}api/institutions`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal", description: data.error ?? "Tidak dapat tambah institusi", variant: "destructive" });
        return;
      }
      toast({ title: "Institusi ditambah", description: `${data.name} (kod: ${data.code})` });
      setName("");
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(inst: Institution) {
    const c = counts[inst.id] ?? { workers: 0, admins: 0 };
    const msg = c.workers > 0
      ? `Padam "${inst.name}"? Pekerja sedia ada (${c.workers} orang) tidak akan dipadam, tetapi mereka tidak lagi terikat dengan institusi ini.`
      : `Padam "${inst.name}"?`;
    if (!confirm(msg)) return;
    const res = await fetch(`${BASE_URL}api/institutions/${inst.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) {
      toast({ title: "Gagal padam", variant: "destructive" });
      return;
    }
    toast({ title: "Institusi dipadam" });
    await load();
  }

  function buildRegisterUrl(code: string): string {
    return `${window.location.origin}${BASE_URL}daftar/${code}`.replace(/\/+/g, "/").replace(":/", "://");
  }

  async function handleCopy(code: string) {
    const url = buildRegisterUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(code);
      toast({ title: "Pautan disalin", description: url });
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast({ title: "Gagal salin", description: url, variant: "destructive" });
    }
  }

  if (!auth) return null;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <header className="flex items-center gap-3">
          <div className="bg-[#54b620]/10 text-[#54b620] rounded-xl p-2">
            <Building2 size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Institusi</h1>
            <p className="text-sm text-muted-foreground">
              Tambah institusi dan kongsi pautan pendaftaran kepada pekerja baru.
            </p>
          </div>
        </header>

        <form onSubmit={handleCreate} className="bg-card border rounded-xl p-4 md:p-5 space-y-3">
          <label className="block text-sm font-medium">Nama institusi baru</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Rumah Seri Kenangan Cheras"
              className="flex-1 border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              maxLength={120}
              disabled={submitting}
            />
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="bg-[#54b620] text-white rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-2"
            >
              <Plus size={16} /> Tambah
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Sistem akan jana kod ringkas (slug) secara automatik daripada nama. Kod ini digunakan dalam pautan pendaftaran.
          </p>
        </form>

        <div className="bg-card border rounded-xl overflow-hidden">
          <div className="px-4 md:px-5 py-3 border-b flex items-center justify-between">
            <h2 className="font-semibold">Senarai institusi</h2>
            <span className="text-xs text-muted-foreground">{items.length} institusi</span>
          </div>
          {loading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Memuat...</div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Belum ada institusi. Tambah satu untuk mula menerima pendaftaran pekerja.
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((inst) => {
                const url = buildRegisterUrl(inst.code);
                const c = counts[inst.id] ?? { workers: 0, admins: 0 };
                return (
                  <li key={inst.id} className="p-4 md:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{inst.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Kod: <span className="font-mono">{inst.code}</span>
                        </p>
                        <div className="flex items-center gap-3 mt-0.5">
                          <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
                            <Users size={12} /> {c.workers} pekerja
                          </p>
                          <p className={`text-xs inline-flex items-center gap-1 ${c.admins > 0 ? "text-[#54b620] font-medium" : "text-muted-foreground"}`}>
                            <Shield size={12} /> {c.admins} pentadbir
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDelete(inst)}
                        className="text-destructive hover:bg-destructive/10 rounded-lg p-2"
                        title="Padam"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="bg-muted/50 rounded-lg px-3 py-2 flex items-center gap-2 text-xs">
                      <LinkIcon size={14} className="shrink-0 text-muted-foreground" />
                      <code className="truncate flex-1 font-mono">{url}</code>
                      <button
                        onClick={() => handleCopy(inst.code)}
                        className="shrink-0 inline-flex items-center gap-1 bg-[#54b620] text-white rounded-md px-2.5 py-1 text-xs font-medium hover:opacity-90"
                      >
                        {copied === inst.code ? <><Check size={12} /> Disalin</> : <><Copy size={12} /> Salin</>}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
