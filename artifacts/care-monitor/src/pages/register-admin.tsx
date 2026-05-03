import { useState } from "react";
import { useLocation } from "wouter";
import { setAuth } from "@/lib/auth";
import { Heart, Lock, User as UserIcon, Building2, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE_URL = import.meta.env.BASE_URL;

export default function RegisterAdminPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !username.trim() || !password) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}api/auth/register-admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionCode: code.trim(),
          username: username.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Pendaftaran gagal", description: data.error ?? "Sila cuba lagi", variant: "destructive" });
        setSubmitting(false);
        return;
      }
      setAuth({
        role: data.role,
        workerId: data.workerId,
        workerName: data.workerName,
        username: data.username,
        institutionId: data.institutionId ?? null,
        institutionName: data.institutionName ?? null,
      });
      toast({ title: `Selamat datang, ${data.workerName}` });
      navigate("/");
    } catch {
      toast({ title: "Ralat sambungan", description: "Tidak dapat menyambung ke pelayan", variant: "destructive" });
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Daftar Pentadbir Institusi</h1>
          <p className="text-muted-foreground mt-1 text-sm">Setiap institusi hanya boleh ada satu pentadbir</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl shadow-md border border-card-border p-8 space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Kod Institusi</label>
            <div className="relative">
              <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Contoh: rumah-seri-kenangan-cheras"
                className="w-full border border-input rounded-lg pl-9 pr-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring font-mono"
                disabled={submitting}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">Dapatkan kod daripada pentadbir utama sistem</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Username</label>
            <div className="relative">
              <UserIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="3-32 aksara: a-z, 0-9, . _ -"
                className="w-full border border-input rounded-lg pl-9 pr-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                disabled={submitting}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Kata Laluan</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Sekurang-kurangnya 4 aksara"
                className="w-full border border-input rounded-lg pl-9 pr-10 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={!code.trim() || !username.trim() || !password || submitting}
            className="w-full text-primary-foreground rounded-xl py-3 font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm bg-[#54b620]"
          >
            {submitting ? "Mendaftar..." : "Daftar"}
          </button>
        </form>

        <div className="text-center mt-6">
          <p className="text-sm text-muted-foreground">
            Sudah ada akaun?{" "}
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="text-[#54b620] font-semibold hover:underline"
            >
              Log masuk
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
