import { useState } from "react";
import { useLocation } from "wouter";
import { getAuth, clearAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import { useToast } from "@/hooks/use-toast";
import { Lock, Eye, EyeOff, KeyRound, ArrowLeft } from "lucide-react";

export default function ChangePasswordPage() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!auth) {
    navigate("/login");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 4) {
      toast({ title: "Kata laluan terlalu pendek", description: "Sekurang-kurangnya 4 aksara", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Kata laluan baharu tidak sepadan", variant: "destructive" });
      return;
    }
    if (newPassword === currentPassword) {
      toast({ title: "Kata laluan baharu mestilah berbeza dari kata laluan semasa", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const username = auth.username ?? (auth.workerId ? null : "admin");
      if (!username) {
        toast({ title: "Sesi tidak sah", description: "Sila log masuk semula.", variant: "destructive" });
        clearAuth();
        navigate("/login");
        return;
      }
      const body = { username, currentPassword, newPassword };
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menukar kata laluan", description: data.error ?? "Sila cuba lagi", variant: "destructive" });
        setSubmitting(false);
        return;
      }
      toast({ title: "Kata laluan berjaya ditukar", description: "Sila log masuk semula." });
      clearAuth();
      navigate("/login");
    } catch (err) {
      toast({ title: "Ralat sambungan", variant: "destructive" });
      setSubmitting(false);
    }
  };

  const displayName = auth.workerName ?? "Pentadbir";
  const displayUsername = auth.username ?? (auth.workerId ? "" : "admin");

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto p-4 lg:p-8">
        <button
          onClick={() => navigate(auth.role === "admin" ? "/" : "/worker")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft size={16} /> Kembali ke Dashboard
        </button>

        <div className="bg-card rounded-2xl shadow-sm border border-card-border p-6 lg:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
              <KeyRound size={20} className="text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">Tukar Kata Laluan</h1>
              <p className="text-sm text-muted-foreground">
                Akaun: <span className="font-medium">{displayName}</span>
                {displayUsername && <span className="text-xs ml-1">({displayUsername})</span>}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Kata Laluan Semasa</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full border border-input rounded-lg pl-9 pr-10 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Kata Laluan Baharu</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full border border-input rounded-lg pl-9 pr-10 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Sekurang-kurangnya 4 aksara</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Sahkan Kata Laluan Baharu</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type={showNew ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full border border-input rounded-lg pl-9 pr-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={!currentPassword || !newPassword || !confirmPassword || submitting}
                className="flex-1 text-primary-foreground rounded-xl py-2.5 font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors bg-[#54b620]"
              >
                {submitting ? "Menukar..." : "Simpan Kata Laluan Baharu"}
              </button>
              <button
                type="button"
                onClick={() => navigate(auth.role === "admin" ? "/" : "/worker")}
                disabled={submitting}
                className="px-5 border border-input rounded-xl py-2.5 font-medium text-sm hover:bg-muted/50"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
