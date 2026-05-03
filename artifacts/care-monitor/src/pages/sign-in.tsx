import { useEffect } from "react";
import { SignIn } from "@clerk/react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function SignInPage() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mobile") === "1") {
        sessionStorage.setItem("caretrack.mobileBridge", "1");
      }
    } catch {}
  }, []);
  const isMobile = (() => {
    try { return sessionStorage.getItem("caretrack.mobileBridge") === "1"; } catch { return false; }
  })();
  const bridgePath = `${basePath}/clerk-bridge${isMobile ? "?mobile=1" : ""}`;
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-4 text-center">
          <Link href="/login">
            <a className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft size={14} />
              Kembali ke log masuk biasa
            </a>
          </Link>
        </div>
        <SignIn
          routing="path"
          path={`${basePath}/sign-in`}
          forceRedirectUrl={bridgePath}
          fallbackRedirectUrl={bridgePath}
        />
      </div>
    </div>
  );
}
