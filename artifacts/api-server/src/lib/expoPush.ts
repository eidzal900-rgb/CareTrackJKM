import { db, pushTokensTable } from "@workspace/db";
import { inArray, eq } from "drizzle-orm";
import { logger } from "./logger";

type Audience = "all" | "admins" | "workers" | "nurses" | "current_shift";

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function isExpoPushToken(t: string): boolean {
  return /^Expo(nent)?PushToken\[.+\]$/.test(t);
}

async function sendBatch(tokens: string[], message: PushMessage): Promise<void> {
  const valid = tokens.filter(isExpoPushToken);
  if (valid.length === 0) return;
  const payload = valid.map((to) => ({
    to,
    sound: "default",
    title: message.title,
    body: message.body,
    data: message.data ?? {},
    priority: "high" as const,
    channelId: "default",
  }));
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const txt = await res.text();
      logger.warn({ status: res.status, body: txt.slice(0, 500) }, "Expo push request failed");
      return;
    }
    const json: any = await res.json().catch(() => null);
    const data = json?.data;
    if (Array.isArray(data)) {
      const dead: string[] = [];
      data.forEach((r: any, i: number) => {
        if (r?.status === "error" && r?.details?.error === "DeviceNotRegistered") {
          dead.push(valid[i]);
        }
      });
      if (dead.length > 0) {
        await db.delete(pushTokensTable).where(inArray(pushTokensTable.token, dead));
        logger.info({ count: dead.length }, "Removed dead push tokens");
      }
    }
  } catch (err) {
    logger.error({ err }, "Expo push send failed");
  }
}

export async function sendPushToAudience(
  audience: Audience,
  message: PushMessage,
): Promise<void> {
  const all = await db.select().from(pushTokensTable);
  let filtered = all;
  if (audience === "admins") {
    filtered = all.filter((t) => t.role === "admin" || t.role === "supervisor");
  } else if (audience === "workers") {
    filtered = all.filter((t) => t.role === "worker");
  } else if (audience === "nurses") {
    filtered = all.filter((t) => t.role === "nurse");
  } else if (audience === "current_shift") {
    filtered = all.filter((t) => t.role !== "admin");
  }
  await sendBatch(filtered.map((t) => t.token), message);
}

export async function sendPushToWorker(
  workerId: number,
  message: PushMessage,
): Promise<void> {
  const tokens = await db
    .select()
    .from(pushTokensTable)
    .where(eq(pushTokensTable.workerId, workerId));
  await sendBatch(tokens.map((t) => t.token), message);
}
