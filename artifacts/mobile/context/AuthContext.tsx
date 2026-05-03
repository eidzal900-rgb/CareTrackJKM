import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { type AuthSession, clearSession, loadSession, saveSession } from "@/lib/auth";
import { registerForPush, unregisterPush } from "@/lib/push";

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signInWithSession: (s: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const s = await loadSession();
      setSession(s);
      setLoading(false);
      if (s) {
        // best-effort re-register push token on app launch
        void registerForPush(s);
      }
    })();
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    const data = await api<AuthSession>("/auth/login", {
      method: "POST",
      body: { username, password },
    });
    await saveSession(data);
    setSession(data);
    void registerForPush(data);
  }, []);

  const signInWithSession = useCallback(async (s: AuthSession) => {
    await saveSession(s);
    setSession(s);
    void registerForPush(s);
  }, []);

  const signOut = useCallback(async () => {
    await unregisterPush();
    await clearSession();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, signIn, signInWithSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
