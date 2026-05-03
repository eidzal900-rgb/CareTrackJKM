import AsyncStorage from "@react-native-async-storage/async-storage";

export interface AuthSession {
  role: "admin" | "worker";
  workerId: number | null;
  workerName: string;
  username: string;
}

const KEY = "caretrack.session.v1";

export async function loadSession(): Promise<AuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.role === "admin" || parsed.role === "worker")) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveSession(s: AuthSession): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
