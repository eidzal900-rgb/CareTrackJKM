export type Role = "admin" | "worker";

export interface AuthState {
  role: Role;
  workerId: number | null;
  workerName: string | null;
  username?: string | null;
  institutionId?: number | null;
  institutionName?: string | null;
}

export function getAuth(): AuthState | null {
  try {
    const raw = localStorage.getItem("caretrack_auth");
    if (!raw) return null;
    return JSON.parse(raw) as AuthState;
  } catch {
    return null;
  }
}

export function setAuth(auth: AuthState) {
  localStorage.setItem("caretrack_auth", JSON.stringify(auth));
}

export function clearAuth() {
  localStorage.removeItem("caretrack_auth");
}
