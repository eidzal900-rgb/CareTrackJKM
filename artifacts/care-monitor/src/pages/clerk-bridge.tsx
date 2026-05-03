import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { setAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Heart, AlertCircle } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL;

export default function ClerkBridgePage() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(true);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      navigate("/sign-in");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}api/auth/clerk-bridge`, {
          method: "POST",
          credentials: "include",
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data?.error ?? "Gagal mengaitkan akaun");
          setWorking(false);
          return;
        }
        let isMobile = false;
        try {
          const params = new URLSearchParams(window.location.search);
          isMobile = params.get("mobile") === "1" || sessionStorage.getItem("caretrack.mobileBridge") === "1";
        } catch {}
        if (isMobile) {
          try { sessionStorage.removeItem("caretrack.mobileBridge"); } catch {}
          const payload = {
            role: data.role,
            workerId: data.workerId,
            workerName: data.workerName,
            username: data.username,
          };
          const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
          window.location.href = `mobile://google-callback?session=${encoded}`;
          return;
        }
        setAuth({
          role: data.role,
          workerId: data.workerId,
          workerName: data.workerName,
          username: data.username,
        });
        toast({ title: `Selamat datang, ${data.workerName}` });
        navigate(data.role === "admin" ? "/" : "/worker");
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Ralat sambungan");
        setWorking(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, user?.id]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center bg-card rounded-2xl shadow-md border p-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg bg-[#54b620]">
          <Heart size={28} className="text-white" />
        </div>

        {!error && working && (
          <>
            <h1 className="text-xl font-semibold mb-1">Mengaitkan akaun anda...</h1>
            <p className="text-sm text-muted-foreground">Sila tunggu sebentar</p>
            <div className="mt-6 w-full bg-muted rounded-full h-1.5 overflow-hidden">
              <div className="bg-[#54b620] h-full animate-pulse" style={{ width: "60%" }} />
            </div>
          </>
        )}

        {error && (
          <>
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-100 text-red-600 mb-4">
              <AlertCircle size={24} />
            </div>
            <h1 className="text-xl font-semibold mb-2">Tidak dapat log masuk</h1>
            <p className="text-sm text-muted-foreground mb-6">{error}</p>
            <div className="flex flex-col gap-2">
              <button
                onClick={async () => { await signOut(); navigate("/login"); }}
                className="w-full py-2.5 rounded-xl bg-[#54b620] text-white font-medium text-sm hover:opacity-90"
              >
                Kembali ke log masuk
              </button>
              <Link href="/login">
                <a className="text-xs text-muted-foreground hover:text-foreground">
                  Atau guna nama pengguna + kata laluan
                </a>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
