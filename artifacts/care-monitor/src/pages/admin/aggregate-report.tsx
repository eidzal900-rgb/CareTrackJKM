import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import { Printer, RefreshCw, FileBarChart } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL;

type AggregateData = {
  range: { from: string; to: string };
  generatedAt: string;
  clients: {
    total: number;
    active: number;
    inactive: number;
    byGender: Record<string, number>;
    byMedication: Record<string, number>;
  };
  workers: {
    total: number;
    active: number;
    inactive: number;
    onlineNow: number;
    byRole: Record<string, number>;
    byGender: Record<string, number>;
  };
  careLogs: {
    total: number;
    byStatus: Record<string, number>;
    byType: Record<string, number>;
    overallCompletionRate: number;
  };
  perWorker: Array<{
    workerId: number;
    name: string;
    completed: number;
    missed: number;
    pending: number;
    total: number;
    completionRate: number;
  }>;
  perClient: Array<{
    clientId: number;
    name: string;
    completed: number;
    missed: number;
    pending: number;
    total: number;
    completionRate: number;
  }>;
  daily: Array<{
    date: string;
    completed: number;
    missed: number;
    pending: number;
    total: number;
  }>;
  reports: {
    total: number;
    byStatus: Record<string, number>;
    byType: Record<string, number>;
  };
  customTasks: { total: number; active: number };
};

const ACTIVITY_LABELS: Record<string, string> = {
  adl: "ADL",
  medication: "Ubatan",
  a2pi: "A2PI",
  custom: "Tambahan",
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  supervisor: "Penyelia",
  nurse: "Jururawat",
  worker: "Pekerja",
};

const GENDER_LABELS: Record<string, string> = {
  lelaki: "Lelaki",
  perempuan: "Perempuan",
  tidak_dinyatakan: "Tidak dinyatakan",
};

const MEDICATION_LABELS: Record<string, string> = {
  pre_packed: "Pra-pek",
  prn: "PRN",
  none: "Tiada",
  tiada: "Tiada",
};

const STATUS_LABELS: Record<string, string> = {
  completed: "Selesai",
  pending: "Belum",
  missed: "Terlepas",
  open: "Terbuka",
  resolved: "Selesai",
  report: "Laporan",
  complaint: "Aduan",
};

function todayISO(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0, 10);
}

function daysAgoISO(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0, 10);
}

function formatDateRange(fromIso: string, toIso: string): string {
  const f = new Date(fromIso).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric" });
  const t = new Date(toIso).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric" });
  return `${f} – ${t}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ms-MY", {
    day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function StatBox({ label, value, accent }: { label: string; value: number | string; accent?: string }) {
  return (
    <div className={`rounded-lg border p-3 ${accent ?? "bg-card"}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 print:break-inside-avoid">
      <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">{title}</h2>
      {children}
    </section>
  );
}

function BreakdownGrid({ data, labels }: { data: Record<string, number>; labels?: Record<string, string> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Tiada data.</p>;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
      {entries.map(([k, v]) => (
        <div key={k} className="rounded border p-2 bg-muted/30">
          <div className="text-xs text-muted-foreground">{labels?.[k] ?? k}</div>
          <div className="text-lg font-medium">{v}</div>
        </div>
      ))}
    </div>
  );
}

export default function AggregateReportPage() {
  const auth = getAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<AggregateData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!auth || auth.role !== "admin") {
      setError("Anda perlu log masuk sebagai pentadbir.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const url = `${BASE_URL}api/reports/aggregate?from=${from}&to=${to}`;
      const headers: Record<string, string> = {};
      if (auth.workerId) headers["x-worker-id"] = String(auth.workerId);
      if (auth.username) headers["x-admin-username"] = auth.username;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      const json = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []); // initial load

  const presets = useMemo(() => [
    { label: "Hari Ini", from: todayISO(), to: todayISO() },
    { label: "7 Hari", from: daysAgoISO(6), to: todayISO() },
    { label: "30 Hari", from: daysAgoISO(29), to: todayISO() },
    { label: "90 Hari", from: daysAgoISO(89), to: todayISO() },
  ], []);

  if (!auth || auth.role !== "admin") return null;

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto print:p-0 print:max-w-none">
        {/* Header — controls hidden when printing */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <FileBarChart size={24} />
              Laporan Himpunan
            </h1>
            <p className="text-sm text-muted-foreground">
              Ringkasan terkumpul aktiviti, pekerja, klien & laporan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 rounded-md border hover:bg-muted text-sm"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Muat semula
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-3 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90 text-sm"
            >
              <Printer size={14} />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>

        {/* Filter — hidden on print */}
        <div className="rounded-lg border bg-card p-4 mb-4 print:hidden">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Dari</label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-2 border rounded-md text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Hingga</label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-2 border rounded-md text-sm"
              />
            </div>
            <button
              onClick={load}
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90 text-sm"
            >
              Jana Laporan
            </button>
            <div className="flex flex-wrap gap-1 ml-auto">
              {presets.map(p => (
                <button
                  key={p.label}
                  onClick={() => { setFrom(p.from); setTo(p.to); setTimeout(load, 0); }}
                  className="px-2 py-1 text-xs border rounded hover:bg-muted"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Print-only header */}
        <div className="hidden print:block mb-4">
          <h1 className="text-2xl font-bold">CareTrack — Laporan Himpunan</h1>
          {data && (
            <>
              <p className="text-sm">Tempoh: {formatDateRange(data.range.from, data.range.to)}</p>
              <p className="text-xs text-muted-foreground">Dijana: {formatDateTime(data.generatedAt)}</p>
            </>
          )}
          <hr className="mt-2" />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 text-red-800 p-3 mb-4">
            Ralat: {error}
          </div>
        )}

        {loading && !data && (
          <div className="text-center py-12 text-muted-foreground">Memuatkan...</div>
        )}

        {data && (
          <div className="space-y-4">
            {/* Summary tiles */}
            <Section title="Ringkasan Utama">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                <StatBox label="Klien aktif" value={data.clients.active} accent="bg-blue-50" />
                <StatBox label="Pekerja aktif" value={data.workers.active} accent="bg-purple-50" />
                <StatBox label="Sedang dlm syif" value={data.workers.onlineNow} accent="bg-green-50" />
                <StatBox label="Aktiviti penjagaan" value={data.careLogs.total} accent="bg-amber-50" />
                <StatBox label="Kadar siap" value={`${data.careLogs.overallCompletionRate}%`} accent="bg-teal-50" />
                <StatBox label="Laporan/Aduan" value={data.reports.total} accent="bg-rose-50" />
              </div>
            </Section>

            {/* Clients */}
            <Section title="Klien">
              <div className="grid grid-cols-3 gap-3 mb-4">
                <StatBox label="Jumlah" value={data.clients.total} />
                <StatBox label="Aktif" value={data.clients.active} />
                <StatBox label="Tidak aktif" value={data.clients.inactive} />
              </div>
              <h3 className="text-sm font-medium mb-2 mt-3">Mengikut Jantina</h3>
              <BreakdownGrid data={data.clients.byGender} labels={GENDER_LABELS} />
              <h3 className="text-sm font-medium mb-2 mt-4">Mengikut Pilihan Ubat</h3>
              <BreakdownGrid data={data.clients.byMedication} labels={MEDICATION_LABELS} />
            </Section>

            {/* Workers */}
            <Section title="Pekerja">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <StatBox label="Jumlah" value={data.workers.total} />
                <StatBox label="Aktif" value={data.workers.active} />
                <StatBox label="Tidak aktif" value={data.workers.inactive} />
                <StatBox label="Sedang dalam syif" value={data.workers.onlineNow} />
              </div>
              <h3 className="text-sm font-medium mb-2 mt-3">Mengikut Peranan</h3>
              <BreakdownGrid data={data.workers.byRole} labels={ROLE_LABELS} />
              <h3 className="text-sm font-medium mb-2 mt-4">Mengikut Jantina</h3>
              <BreakdownGrid data={data.workers.byGender} labels={GENDER_LABELS} />
            </Section>

            {/* Care logs */}
            <Section title="Aktiviti Penjagaan dalam Tempoh">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <StatBox label="Jumlah" value={data.careLogs.total} />
                <StatBox label="Selesai" value={data.careLogs.byStatus.completed ?? 0} accent="bg-green-50" />
                <StatBox label="Belum" value={data.careLogs.byStatus.pending ?? 0} accent="bg-yellow-50" />
                <StatBox label="Terlepas" value={data.careLogs.byStatus.missed ?? 0} accent="bg-red-50" />
              </div>
              <h3 className="text-sm font-medium mb-2 mt-3">Mengikut Jenis Aktiviti</h3>
              <BreakdownGrid data={data.careLogs.byType} labels={ACTIVITY_LABELS} />
            </Section>

            {/* Per worker */}
            {data.perWorker.length > 0 && (
              <Section title="Prestasi Pekerja (dalam tempoh)">
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs uppercase">
                      <tr>
                        <th className="text-left p-2">Nama Pekerja</th>
                        <th className="text-right p-2">Jumlah</th>
                        <th className="text-right p-2 text-green-700">Selesai</th>
                        <th className="text-right p-2 text-yellow-700">Belum</th>
                        <th className="text-right p-2 text-red-700">Terlepas</th>
                        <th className="text-right p-2">Kadar Siap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.perWorker.map(w => (
                        <tr key={w.workerId} className="border-t">
                          <td className="p-2">{w.name}</td>
                          <td className="text-right p-2 font-medium">{w.total}</td>
                          <td className="text-right p-2 text-green-700">{w.completed}</td>
                          <td className="text-right p-2 text-yellow-700">{w.pending}</td>
                          <td className="text-right p-2 text-red-700">{w.missed}</td>
                          <td className="text-right p-2 font-medium">{w.completionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* Per client */}
            {data.perClient.length > 0 && (
              <Section title="Aktiviti Mengikut Klien">
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs uppercase">
                      <tr>
                        <th className="text-left p-2">Nama Klien</th>
                        <th className="text-right p-2">Jumlah</th>
                        <th className="text-right p-2 text-green-700">Selesai</th>
                        <th className="text-right p-2 text-yellow-700">Belum</th>
                        <th className="text-right p-2 text-red-700">Terlepas</th>
                        <th className="text-right p-2">Kadar Siap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.perClient.map(c => (
                        <tr key={c.clientId} className="border-t">
                          <td className="p-2">{c.name}</td>
                          <td className="text-right p-2 font-medium">{c.total}</td>
                          <td className="text-right p-2 text-green-700">{c.completed}</td>
                          <td className="text-right p-2 text-yellow-700">{c.pending}</td>
                          <td className="text-right p-2 text-red-700">{c.missed}</td>
                          <td className="text-right p-2 font-medium">{c.completionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* Daily breakdown */}
            {data.daily.length > 0 && (
              <Section title="Pecahan Harian">
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs uppercase">
                      <tr>
                        <th className="text-left p-2">Tarikh</th>
                        <th className="text-right p-2">Jumlah</th>
                        <th className="text-right p-2 text-green-700">Selesai</th>
                        <th className="text-right p-2 text-yellow-700">Belum</th>
                        <th className="text-right p-2 text-red-700">Terlepas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.daily.map(d => (
                        <tr key={d.date} className="border-t">
                          <td className="p-2">{new Date(d.date).toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" })}</td>
                          <td className="text-right p-2 font-medium">{d.total}</td>
                          <td className="text-right p-2 text-green-700">{d.completed}</td>
                          <td className="text-right p-2 text-yellow-700">{d.pending}</td>
                          <td className="text-right p-2 text-red-700">{d.missed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* Reports */}
            <Section title="Laporan & Aduan dalam Tempoh">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <StatBox label="Jumlah" value={data.reports.total} />
                <StatBox label="Terbuka" value={data.reports.byStatus.open ?? 0} accent="bg-amber-50" />
                <StatBox label="Selesai" value={data.reports.byStatus.resolved ?? 0} accent="bg-green-50" />
                <StatBox label="Tugas tambahan aktif" value={data.customTasks.active} />
              </div>
              <h3 className="text-sm font-medium mb-2 mt-3">Mengikut Jenis</h3>
              <BreakdownGrid data={data.reports.byType} labels={STATUS_LABELS} />
            </Section>

            {/* Footer */}
            <div className="text-xs text-muted-foreground text-center pt-4 print:pt-2">
              Dijana oleh CareTrack pada {formatDateTime(data.generatedAt)}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
