import { useEffect } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import { useGetWorker, getGetWorkerQueryKey } from "@workspace/api-client-react";
import { User, Mail, Phone, Shield, Circle, UserCircle2 } from "lucide-react";

const roleLabel = (r?: string) => {
  switch (r) {
    case "supervisor": return "Penyelia";
    case "nurse": return "Jururawat";
    case "worker": return "Pekerja Penjagaan";
    case "admin": return "Pentadbir";
    default: return r ?? "-";
  }
};

const genderLabel = (g?: string | null) => {
  if (!g) return null;
  if (g === "lelaki") return "Lelaki";
  if (g === "perempuan") return "Perempuan";
  return g;
};

export default function ProfilePage() {
  const auth = getAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!auth) navigate("/login");
  }, [auth]);

  const workerId = auth?.workerId ?? 0;
  const { data: worker, isLoading } = useGetWorker(workerId, {
    query: { enabled: !!workerId, queryKey: getGetWorkerQueryKey(workerId) },
  });

  if (!auth) return null;

  return (
    <AppShell>
      <div className="p-6 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-foreground mb-1">Profil Saya</h1>
        <p className="text-muted-foreground text-sm mb-6">Maklumat akaun anda</p>

        {!workerId ? (
          <div className="bg-card border border-card-border rounded-xl p-8 text-center">
            <UserCircle2 size={48} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="font-medium text-foreground">Akaun Pentadbir</p>
            <p className="text-sm text-muted-foreground mt-1">
              Sesi ini log masuk sebagai Pentadbir tanpa rekod pekerja peribadi.
            </p>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 bg-muted rounded-xl animate-pulse" />
            ))}
          </div>
        ) : !worker ? (
          <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-6 text-center">
            <p className="text-sm text-destructive">Maklumat pekerja tidak ditemui.</p>
          </div>
        ) : (
          <div className="bg-card border border-card-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-6 flex items-center gap-4 border-b border-border bg-gradient-to-r from-primary/5 to-transparent">
              <div className="w-16 h-16 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                <span className="text-primary font-semibold text-2xl">{worker.name[0]}</span>
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-lg text-foreground truncate">{worker.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground font-medium">
                    {roleLabel(worker.role)}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${
                    worker.isOnline ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"
                  }`}>
                    <Circle size={6} className={worker.isOnline ? "fill-green-600 text-green-600" : "fill-muted-foreground text-muted-foreground"} />
                    {worker.isOnline ? "Dalam talian" : "Luar talian"}
                  </span>
                </div>
              </div>
            </div>
            <dl className="divide-y divide-border">
              <Row icon={<Mail size={16} />} label="E-mel" value={worker.email} />
              <Row icon={<Phone size={16} />} label="Telefon" value={worker.phone || "—"} />
              <Row icon={<User size={16} />} label="Jantina" value={genderLabel(worker.gender) ?? "—"} />
              <Row icon={<Shield size={16} />} label="Peranan" value={roleLabel(worker.role)} />
            </dl>
            <div className="px-6 py-3 bg-muted/30 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Untuk mengemaskini maklumat profil, sila hubungi pentadbir.
              </p>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-6 py-3.5">
      <div className="text-muted-foreground shrink-0">{icon}</div>
      <div className="flex-1 min-w-0 flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-sm font-medium text-foreground text-right truncate">{value}</span>
      </div>
    </div>
  );
}
