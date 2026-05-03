import { useState } from "react";
import { useLocation } from "wouter";
import { setAuth } from "@/lib/auth";
import { Heart, Lock, User as UserIcon, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Log masuk gagal", description: data.error ?? "Sila cuba lagi", variant: "destructive" });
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
      navigate(data.role === "admin" ? "/" : "/worker");
    } catch (err) {
      toast({ title: "Ralat sambungan", description: "Tidak dapat menyambung ke pelayan", variant: "destructive" });
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    navigate("/sign-in");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">CareTrack JKM</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sistem Pengurusan Penjagaan</p>
        </div>

        <form onSubmit={handleLogin} className="bg-card rounded-2xl shadow-md border border-card-border p-8">
          <h2 className="text-lg font-semibold mb-6 text-foreground">Log Masuk</h2>

          <div className="space-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Nama Pengguna</label>
              <div className="relative">
                <UserIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Contoh: eidzal atau admin"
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
                  autoComplete="current-password"
                  placeholder="••••"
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
              <div className="flex items-center justify-end mt-1.5">
                <button
                  type="button"
                  onClick={() => navigate("/lupa-katalaluan")}
                  className="text-xs text-[#54b620] font-semibold hover:underline"
                >
                  Lupa kata laluan?
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!username.trim() || !password || submitting}
            className="w-full text-primary-foreground rounded-xl py-3 font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm bg-[#54b620] mb-3"
          >
            {submitting ? "Memuat..." : "Masuk"}
          </button>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card px-2 text-muted-foreground">atau</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2 border border-input rounded-xl py-2.5 font-medium text-sm bg-background hover:bg-muted/50 transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Log masuk dengan Google
          </button>
        </form>

        <div className="text-center mt-6 space-y-2">
          <p className="text-sm text-muted-foreground">
            Pekerja baru?{" "}
            <button
              type="button"
              onClick={() => navigate("/daftar")}
              className="text-[#54b620] font-semibold hover:underline"
            >
              Daftar di sini
            </button>
          </p>
          <p className="text-sm text-muted-foreground">
            Pentadbir baru?{" "}
            <button
              type="button"
              onClick={() => navigate("/daftar-admin")}
              className="text-[#54b620] font-semibold hover:underline"
            >
              Daftar pentadbir
            </button>
          </p>
          <p className="text-xs text-muted-foreground">CareTrack RSK — Sistem Pemantauan Penjagaan Klien</p>
        </div>
      </div>
    </div>
  );
}
