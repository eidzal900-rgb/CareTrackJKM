import { useState } from "react";
import { useLocation } from "wouter";
import { setAuth } from "@/lib/auth";
import { useGetWorkers } from "@workspace/api-client-react";
import { Heart, Shield, Stethoscope } from "lucide-react";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const [selectedRole, setSelectedRole] = useState<"admin" | "worker" | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<number | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);

  const { data: workers = [], isLoading } = useGetWorkers();
  const activeWorkers = workers.filter(w => w.isActive);

  const handleLogin = () => {
    if (!selectedRole) return;
    if (selectedRole === "worker" && !selectedWorkerId) return;
    const worker = activeWorkers.find(w => w.id === selectedWorkerId);
    const supervisorUnits = new Set(["unit kesihatan", "unit fisioterapi", "unit kebajikan", "unit heip"]);
    const isSupervisorUnit = selectedRole === "worker" && !!selectedUnit && supervisorUnits.has(selectedUnit.toLowerCase());
    const effectiveRole: "admin" | "worker" = selectedRole === "worker" && (worker?.role === "supervisor" || isSupervisorUnit) ? "admin" : selectedRole;
    setAuth({
      role: effectiveRole,
      workerId: selectedRole === "worker" ? selectedWorkerId : null,
      workerName: selectedRole === "worker" && worker ? worker.name : null,
      unit: selectedRole === "worker" ? selectedUnit : null,
    });
    navigate(effectiveRole === "admin" ? "/" : "/worker");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">CareTrack RSK</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sistem Pengurusan Penjagaan</p>
        </div>

        <div className="bg-card rounded-2xl shadow-md border border-card-border p-8">
          <h2 className="text-lg font-semibold mb-6 text-foreground">Log masuk sebagai</h2>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              onClick={() => { setSelectedRole("admin"); setSelectedWorkerId(null); }}
              className={`flex flex-col items-center gap-2 p-5 rounded-xl border-2 transition-all ${
                selectedRole === "admin"
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/40 hover:bg-muted/30"
              }`}
            >
              <Shield size={28} className={selectedRole === "admin" ? "text-primary" : "text-muted-foreground"} />
              <span className={`font-semibold text-sm ${selectedRole === "admin" ? "text-primary" : "text-foreground"}`}>
                Pentadbir
              </span>
              <span className="text-xs text-muted-foreground text-center">Admin kawalan penuh</span>
            </button>

            <button
              onClick={() => setSelectedRole("worker")}
              className={`flex flex-col items-center gap-2 p-5 rounded-xl border-2 transition-all ${
                selectedRole === "worker"
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/40 hover:bg-muted/30"
              }`}
            >
              <Stethoscope size={28} className={selectedRole === "worker" ? "text-primary" : "text-muted-foreground"} />
              <span className={`font-semibold text-sm ${selectedRole === "worker" ? "text-primary" : "text-foreground"}`}>Warga Kerja</span>
              <span className="text-xs text-muted-foreground text-center">Kakitangan penjagaan</span>
            </button>
          </div>

          {selectedRole === "worker" && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-foreground mb-2">Unit</label>
              <select
                value={selectedUnit ?? ""}
                onChange={(e) => setSelectedUnit(e.target.value || null)}
                className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">-- Pilih unit --</option>
                <option value="Unit Kesihatan">Unit Kesihatan</option>
                <option value="Unit Fisioterapi">Unit Fisioterapi</option>
                <option value="Unit Kebajikan">Unit Kebajikan</option>
                <option value="Unit HEIP">Unit HEIP</option>
              </select>
            </div>
          )}

          {selectedRole === "worker" && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-foreground mb-2">Pilih Pekerja</label>
              {isLoading ? (
                <div className="h-10 bg-muted rounded-lg animate-pulse" />
              ) : (
                <select
                  value={selectedWorkerId ?? ""}
                  onChange={(e) => setSelectedWorkerId(Number(e.target.value))}
                  className="w-full border border-input rounded-lg px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">-- Pilih nama anda --</option>
                  {activeWorkers.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.role})</option>
                  ))}
                </select>
              )}
              {activeWorkers.length === 0 && !isLoading && (
                <p className="text-xs text-muted-foreground mt-2">Tiada pekerja aktif. Sila log masuk sebagai Pentadbir dahulu.</p>
              )}
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={!selectedRole || (selectedRole === "worker" && !selectedWorkerId)}
            className="w-full text-primary-foreground rounded-xl py-3 font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm bg-[#54b620]"
          >
            Masuk
          </button>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">CareTrack RSK— Sistem Pemantauan Penjagaan Klien</p>
      </div>
    </div>
  );
}
