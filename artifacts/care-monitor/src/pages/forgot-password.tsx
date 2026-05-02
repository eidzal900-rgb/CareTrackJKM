import { useState } from "react";
import { useLocation } from "wouter";
import { Heart, Phone, User as UserIcon, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE_URL = import.meta.env.BASE_URL;

export default function ForgotPasswordPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ workerName: string; username: string; tempPassword: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !phone.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Tidak berjaya", description: data.error ?? "Sila cuba lagi", variant: "destructive" });
        return;
      }
      setResult({
        workerName: data.workerName,
        username: data.username,
        tempPassword: data.tempPassword,
      });
    } catch {
      toast({ title: "Ralat sambungan", description: "Tidak dapat menyambung ke pelayan", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Lupa Kata Laluan</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sahkan identiti melalui nombor telefon</p>
        </div>

        {result ? (
          <div className="bg-card rounded-2xl shadow-md border p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#54b620]">
              <CheckCircle2 size={24} />
              <h2 className="font-semibold">Kata laluan ditetapkan semula</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Hai <span className="font-semibold text-foreground">{result.workerName}</span>, kata laluan anda telah ditetapkan semula kepada kata laluan asal.
            </p>
            <div className="bg-muted/50 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Nama pengguna</span>
                <span className="font-mono font-semibold">{result.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kata laluan baru</span>
                <span className="font-mono font-semibold text-[#54b620]">{result.tempPassword}</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Sila log masuk dengan kata laluan ini, kemudian tukar kepada kata laluan baru di menu <span className="font-semibold">Tukar Kata Laluan</span>.
            </p>
            <button
              onClick={() => navigate("/login")}
              className="w-full bg-[#54b620] text-white rounded-xl py-3 font-semibold text-sm hover:opacity-90 transition-colors"
            >
              Pergi ke log masuk
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-card rounded-2xl shadow-md border p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Nama pengguna</label>
              <div className="relative">
                <UserIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Contoh: eidzal"
                  className="w-full border border-input rounded-lg pl-9 pr-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={submitting}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Nombor telefon berdaftar</label>
              <div className="relative">
                <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  placeholder="Contoh: 0123456789"
                  className="w-full border border-input rounded-lg pl-9 pr-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={submitting}
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                Nombor mestilah sama dengan yang disimpan dalam sistem.
              </p>
            </div>

            <button
              type="submit"
              disabled={!username.trim() || !phone.trim() || submitting}
              className="w-full bg-[#54b620] text-white rounded-xl py-3 font-semibold text-sm hover:opacity-90 disabled:opacity-40 transition-colors"
            >
              {submitting ? "Memproses..." : "Tetapkan semula kata laluan"}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="text-xs text-muted-foreground hover:underline inline-flex items-center gap-1"
              >
                <ArrowLeft size={12} /> Kembali ke log masuk
              </button>
            </div>

            <p className="text-xs text-muted-foreground text-center pt-2 border-t">
              Tiada nombor telefon dalam rekod? Hubungi pentadbir untuk bantuan.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
