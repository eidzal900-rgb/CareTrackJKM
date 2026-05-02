import { SignIn } from "@clerk/react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function SignInPage() {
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
          forceRedirectUrl={`${basePath}/clerk-bridge`}
          fallbackRedirectUrl={`${basePath}/clerk-bridge`}
        />
      </div>
    </div>
  );
}
