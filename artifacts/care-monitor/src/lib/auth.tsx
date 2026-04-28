import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Worker } from "@workspace/api-client-react";

type Role = "admin" | "worker" | null;

interface AuthState {
  role: Role;
  workerId: number | null;
  workerData: Worker | null;
  unit: string | null;
}

interface AuthContextType extends AuthState {
  login: (role: Role, workerId?: number, workerData?: Worker, unit?: string | null) => void;
  logout: () => void;
  isInitialized: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    role: null,
    workerId: null,
    workerData: null,
    unit: null,
  });
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    try {
      const storedRole = localStorage.getItem("caretrack_role") as Role;
      const storedWorkerId = localStorage.getItem("caretrack_workerId");
      const storedWorkerData = localStorage.getItem("caretrack_workerData");
      const storedUnit = localStorage.getItem("caretrack_unit");

      setState({
        role: storedRole || null,
        workerId: storedWorkerId ? parseInt(storedWorkerId, 10) : null,
        workerData: storedWorkerData ? JSON.parse(storedWorkerData) : null,
        unit: storedUnit || null,
      });
    } catch (e) {
      console.error("Failed to restore auth state", e);
    } finally {
      setIsInitialized(true);
    }
  }, []);

  const login = (role: Role, workerId?: number, workerData?: Worker, unit?: string | null) => {
    setState({ role, workerId: workerId || null, workerData: workerData || null, unit: unit || null });
    if (role) localStorage.setItem("caretrack_role", role);
    else localStorage.removeItem("caretrack_role");

    if (workerId) localStorage.setItem("caretrack_workerId", workerId.toString());
    else localStorage.removeItem("caretrack_workerId");

    if (workerData) localStorage.setItem("caretrack_workerData", JSON.stringify(workerData));
    else localStorage.removeItem("caretrack_workerData");

    if (unit) localStorage.setItem("caretrack_unit", unit);
    else localStorage.removeItem("caretrack_unit");
  };

  const logout = () => {
    setState({ role: null, workerId: null, workerData: null, unit: null });
    localStorage.removeItem("caretrack_role");
    localStorage.removeItem("caretrack_workerId");
    localStorage.removeItem("caretrack_workerData");
    localStorage.removeItem("caretrack_unit");
  };

  return (
    <AuthContext.Provider value={{ ...state, login, logout, isInitialized }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
