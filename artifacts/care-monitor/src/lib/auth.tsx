import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Worker } from "@workspace/api-client-react";

type Role = "admin" | "worker" | null;

interface AuthState {
  role: Role;
  workerId: number | null;
  workerData: Worker | null;
}

interface AuthContextType extends AuthState {
  login: (role: Role, workerId?: number, workerData?: Worker) => void;
  logout: () => void;
  isInitialized: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    role: null,
    workerId: null,
    workerData: null,
  });
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    try {
      const storedRole = localStorage.getItem("caretrack_role") as Role;
      const storedWorkerId = localStorage.getItem("caretrack_workerId");
      const storedWorkerData = localStorage.getItem("caretrack_workerData");

      setState({
        role: storedRole || null,
        workerId: storedWorkerId ? parseInt(storedWorkerId, 10) : null,
        workerData: storedWorkerData ? JSON.parse(storedWorkerData) : null,
      });
    } catch (e) {
      console.error("Failed to restore auth state", e);
    } finally {
      setIsInitialized(true);
    }
  }, []);

  const login = (role: Role, workerId?: number, workerData?: Worker) => {
    setState({ role, workerId: workerId || null, workerData: workerData || null });
    if (role) localStorage.setItem("caretrack_role", role);
    else localStorage.removeItem("caretrack_role");

    if (workerId) localStorage.setItem("caretrack_workerId", workerId.toString());
    else localStorage.removeItem("caretrack_workerId");

    if (workerData) localStorage.setItem("caretrack_workerData", JSON.stringify(workerData));
    else localStorage.removeItem("caretrack_workerData");
  };

  const logout = () => {
    setState({ role: null, workerId: null, workerData: null });
    localStorage.removeItem("caretrack_role");
    localStorage.removeItem("caretrack_workerId");
    localStorage.removeItem("caretrack_workerData");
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
