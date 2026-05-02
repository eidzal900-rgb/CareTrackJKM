import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { setAuth } from "@/lib/auth";
import { Heart, Building2, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE_URL = import.meta.env.BASE_URL;

interface Institution {
  id: number;
  name: string;
  code: string;
}

// /daftar — list all institutions, user picks one
export function RegisterIndexPage() {
  const [, navigate] = useLocation();
  const [items, setItems] = useState<Institution[] | null>(null);

  useEffect(() => {
    fetch(`${BASE_URL}api/institutions`)
      .then((r) => r.json())
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Daftar Pekerja Baru</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sila pilih institusi anda</p>
        </div>

        <div className="bg-card rounded-2xl shadow-md border p-6">
          {items === null ? (
            <p className="text-sm text-muted-foreground text-center">Memuat...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center">
              Belum ada institusi. Sila hubungi pentadbir untuk mendapatkan pautan pendaftaran.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((inst) => (
                <li key={inst.id}>
                  <button
                    onClick={() => navigate(`/daftar/${inst.code}`)}
                    className="w-full text-left flex items-center gap-3 border rounded-xl p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="bg-[#54b620]/10 text-[#54b620] rounded-lg p-2">
                      <Building2 size={20} />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{inst.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{inst.code}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 text-center">
            <button onClick={() => navigate("/login")} className="text-xs text-muted-foreground hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={12} /> Kembali ke log masuk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// /daftar/:code — registration form for a specific institution
export function RegisterPage() {
  const [, navigate] = useLocation();
  const [, params] = useRoute<{ code: string }>("/daftar/:code");
  const code = params?.code ?? "";
  const { toast } = useToast();

  const [institution, setInstitution] = useState<Institution | null | "notfound">(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<string>("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!code) return;
    fetch(`${BASE_URL}api/institutions/by-code/${encodeURIComponent(code)}`)
      .then((r) => r.ok ? r.json() : Promise.reject(r.status))
      .then(setInstitution)
      .catch(() => setInstitution("notfound"));
  }, [code]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast({ title: "Kata laluan tidak sepadan", variant: "destructive" });
      return;
    }
    if (password.length < 4) {
      toast({ title: "Kata laluan mestilah sekurang-kurangnya 4 aksara", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionCode: code,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          gender: gender || undefined,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Pendaftaran gagal", description: data.error ?? "Sila cuba lagi", variant: "destructive" });
        return;
      }
      setAuth({
        role: data.role,
        workerId: data.workerId,
        workerName: data.workerName,
        username: data.username,
      });
      toast({ title: `Selamat datang, ${data.workerName}`, description: `Anda kini berdaftar di ${data.institutionName}.` });
      navigate("/worker");
    } catch {
      toast({ title: "Ralat sambungan", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  if (institution === null) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Memuat...</div>;
  }
  if (institution === "notfound") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="bg-card rounded-2xl shadow-md border p-6 max-w-md w-full text-center">
          <h1 className="text-lg font-bold mb-2">Pautan tidak sah</h1>
          <p className="text-sm text-muted-foreground mb-4">
            Institusi dengan kod <span className="font-mono">{code}</span> tidak dijumpai.
          </p>
          <button onClick={() => navigate("/daftar")} className="text-sm text-[#54b620] hover:underline">
            Lihat senarai institusi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
            <Heart size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Daftar di {institution.name}</h1>
          <p className="text-muted-foreground mt-1 text-sm">Cipta akaun pekerja anda</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl shadow-md border p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Nama penuh</label>
            <input
              type="text" value={name} onChange={(e) => setName(e.target.value)} required
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Emel</label>
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            />
            <p className="text-xs text-muted-foreground mt-1">Username anda akan dijana daripada emel ini.</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Nombor telefon (pilihan)</label>
            <input
              type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel"
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Jantina (pilihan)</label>
            <select
              value={gender} onChange={(e) => setGender(e.target.value)}
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            >
              <option value="">— Pilih —</option>
              <option value="lelaki">Lelaki</option>
              <option value="perempuan">Perempuan</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Kata laluan</label>
            <input
              type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={4} autoComplete="new-password"
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Sahkan kata laluan</label>
            <input
              type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password"
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={submitting}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !name.trim() || !email.trim() || !password || !confirm}
            className="w-full bg-[#54b620] text-white rounded-xl py-3 font-semibold text-sm hover:opacity-90 disabled:opacity-40 transition-colors"
          >
            {submitting ? "Mendaftar..." : "Daftar"}
          </button>

          <div className="text-center">
            <button type="button" onClick={() => navigate("/login")} className="text-xs text-muted-foreground hover:underline inline-flex items-center gap-1">
              <ArrowLeft size={12} /> Sudah ada akaun? Log masuk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
