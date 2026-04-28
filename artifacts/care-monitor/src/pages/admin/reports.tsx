import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import {
  useGetReports,
  useUpdateReport,
  getGetReportsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  MessageSquareWarning,
  AlertTriangle,
  MessageSquare,
  Check,
  RotateCcw,
  Send,
  X,
  Filter,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type StatusFilter = "all" | "open" | "resolved";
type TypeFilter = "all" | "report" | "complaint";

export default function AdminReportsPage() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [respondId, setRespondId] = useState<number | null>(null);
  const [respondText, setRespondText] = useState("");

  const { data: reports = [], isLoading } = useGetReports({});
  const updateReport = useUpdateReport();

  const filtered = reports.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (typeFilter !== "all" && r.type !== typeFilter) return false;
    return true;
  });

  const counts = {
    openTotal: reports.filter(r => r.status === "open").length,
    complaints: reports.filter(r => r.status === "open" && r.type === "complaint").length,
    reports: reports.filter(r => r.status === "open" && r.type !== "complaint").length,
  };

  const openRespond = (id: number, existing: string | null | undefined) => {
    setRespondId(id);
    setRespondText(existing ?? "");
  };

  const submitRespond = () => {
    if (!respondId) return;
    updateReport.mutate(
      { id: respondId, data: { adminResponse: respondText.trim() || null, status: "resolved" } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetReportsQueryKey() });
          setRespondId(null);
          setRespondText("");
          toast({ title: "Respon dihantar — laporan diselesaikan" });
        },
        onError: (e: unknown) => {
          const msg = e instanceof Error ? e.message : "Gagal hantar respon";
          toast({ title: msg, variant: "destructive" });
        },
      },
    );
  };

  const toggleStatus = (id: number, currentStatus: string) => {
    const newStatus = currentStatus === "open" ? "resolved" : "open";
    updateReport.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetReportsQueryKey() });
          toast({ title: newStatus === "resolved" ? "Laporan diselesaikan" : "Laporan dibuka semula" });
        },
        onError: () => toast({ title: "Gagal kemaskini", variant: "destructive" }),
      },
    );
  };

  if (!auth) return null;

  return (
    <AppShell>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-1">
          <MessageSquareWarning size={24} className="text-orange-600" />
          <h1 className="text-2xl font-bold text-foreground">Laporan & Aduan</h1>
        </div>
        <p className="text-muted-foreground text-sm mb-5">
          Semua laporan dan aduan dari pekerja. Sebagai penyelia / admin, anda boleh balas dan tandakan sebagai selesai.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          <SummaryCard
            label="Belum Dijawab"
            value={counts.openTotal}
            color="bg-yellow-100 text-yellow-800"
            icon={<MessageSquareWarning size={18} className="text-yellow-700" />}
          />
          <SummaryCard
            label="Aduan Terbuka"
            value={counts.complaints}
            color="bg-red-100 text-red-800"
            icon={<AlertTriangle size={18} className="text-red-700" />}
          />
          <SummaryCard
            label="Laporan Terbuka"
            value={counts.reports}
            color="bg-blue-100 text-blue-800"
            icon={<MessageSquare size={18} className="text-blue-700" />}
          />
        </div>

        <div className="bg-card border border-card-border rounded-xl shadow-sm">
          <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-border flex items-center gap-2 flex-wrap">
            <Filter size={14} className="text-muted-foreground shrink-0" />
            <SegmentGroup
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as StatusFilter)}
              options={[
                { v: "open", l: "Terbuka" },
                { v: "resolved", l: "Selesai" },
                { v: "all", l: "Semua" },
              ]}
            />
            <span className="w-px h-5 bg-border mx-1" />
            <SegmentGroup
              value={typeFilter}
              onChange={(v) => setTypeFilter(v as TypeFilter)}
              options={[
                { v: "all", l: "Semua Jenis" },
                { v: "report", l: "Laporan" },
                { v: "complaint", l: "Aduan" },
              ]}
            />
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Memuatkan...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground text-sm">
              <MessageSquareWarning size={36} className="mx-auto mb-2 opacity-30" />
              <p>Tiada laporan untuk paparan ini</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map(r => (
                <div key={r.id} className="px-4 py-4 sm:px-5">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        r.type === "complaint" ? "bg-red-100" : "bg-blue-100"
                      }`}
                    >
                      {r.type === "complaint" ? (
                        <AlertTriangle size={16} className="text-red-700" />
                      ) : (
                        <MessageSquare size={16} className="text-blue-700" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-foreground">{r.title}</p>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            r.status === "open"
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          {r.status === "open" ? "Terbuka" : "Selesai"}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            r.type === "complaint"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {r.type === "complaint" ? "Aduan" : "Laporan"}
                        </span>
                      </div>
                      <p className="text-sm text-foreground mt-1.5 whitespace-pre-wrap">{r.description}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {r.workerName ? <>Dari <strong className="text-foreground">{r.workerName}</strong></> : "Anonim"}
                        {r.clientName && <> · Klien: {r.clientName}</>}
                        {" · "}
                        {new Date(r.createdAt).toLocaleString("ms-MY", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>

                      {r.adminResponse && (
                        <div className="mt-3 p-3 bg-primary/5 border-l-4 border-primary rounded">
                          <p className="text-xs font-semibold text-primary mb-1">Respon Admin:</p>
                          <p className="text-sm whitespace-pre-wrap">{r.adminResponse}</p>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => openRespond(r.id, r.adminResponse)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                        >
                          <Send size={12} />
                          {r.adminResponse ? "Edit Respon" : "Balas"}
                        </button>
                        <button
                          onClick={() => toggleStatus(r.id, r.status)}
                          disabled={updateReport.isPending}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                            r.status === "open"
                              ? "border-green-300 text-green-700 hover:bg-green-50"
                              : "border-yellow-300 text-yellow-700 hover:bg-yellow-50"
                          } disabled:opacity-50`}
                        >
                          {r.status === "open" ? (
                            <>
                              <Check size={12} />
                              Tanda Selesai
                            </>
                          ) : (
                            <>
                              <RotateCcw size={12} />
                              Buka Semula
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={respondId !== null}
        onOpenChange={open => {
          if (!open) {
            setRespondId(null);
            setRespondText("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Balas Laporan</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Mesej ini akan dipaparkan kepada pekerja yang menghantar laporan dan laporan akan ditandakan sebagai selesai.
            </p>
            <textarea
              value={respondText}
              onChange={e => setRespondText(e.target.value)}
              placeholder="Tulis respon anda di sini..."
              rows={5}
              className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
          <div className="flex gap-3 mt-2">
            <button
              onClick={() => {
                setRespondId(null);
                setRespondText("");
              }}
              className="flex-1 border border-border rounded-lg py-2.5 text-sm font-medium hover:bg-muted"
            >
              <X size={14} className="inline mr-1" />
              Batal
            </button>
            <button
              onClick={submitRespond}
              disabled={updateReport.isPending}
              className="flex-1 bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              <Send size={14} className="inline mr-1" />
              Hantar
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function SummaryCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-card-border rounded-xl p-3 sm:p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className={`w-9 h-9 rounded-full flex items-center justify-center ${color.split(" ")[0]}`}>{icon}</span>
        <span className="text-2xl sm:text-3xl font-bold text-foreground">{value}</span>
      </div>
      <p className="text-xs text-muted-foreground mt-1.5 leading-tight">{label}</p>
    </div>
  );
}

function SegmentGroup<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { v: T; l: string }[];
}) {
  return (
    <div className="inline-flex bg-muted rounded-lg p-0.5">
      {options.map(o => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
            value === o.v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}
