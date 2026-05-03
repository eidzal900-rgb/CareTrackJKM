import Constants from "expo-constants";

const ENV_DOMAIN =
  (process.env.EXPO_PUBLIC_API_DOMAIN as string | undefined) ||
  ((Constants?.expoConfig as any)?.extra?.EXPO_PUBLIC_API_DOMAIN as string | undefined) ||
  (process.env.EXPO_PUBLIC_DOMAIN as string | undefined) ||
  ((Constants?.expoConfig as any)?.extra?.EXPO_PUBLIC_DOMAIN as string | undefined);

export function apiBaseUrl(): string {
  if (ENV_DOMAIN && ENV_DOMAIN.length > 0) {
    return `https://${ENV_DOMAIN}`;
  }
  // Web preview fallback (running inside same origin proxy)
  if (typeof window !== "undefined" && (window as any).location?.origin) {
    return (window as any).location.origin as string;
  }
  return "";
}

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  adminUsername?: string | null;
  workerId?: number | null;
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const base = apiBaseUrl();
  const url = `${base}/api${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json",
  };
  if (opts.adminUsername) {
    headers["x-admin-username"] = opts.adminUsername;
  }
  if (opts.workerId != null) {
    headers["x-worker-id"] = String(opts.workerId);
  }
  const res = await fetch(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg = (data && typeof data === "object" && "error" in data)
      ? String((data as any).error)
      : `Permintaan gagal (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}
