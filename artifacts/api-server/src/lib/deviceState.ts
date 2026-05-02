import { db, deviceSettingsTable, type DeviceSettings } from "@workspace/db";
import { eq } from "drizzle-orm";

const SETTINGS_ID = 1;

export type DeviceState = {
  buzzer: boolean;
  ack: boolean;
  updatedAt: string;
};

let state: DeviceState = {
  buzzer: false,
  ack: false,
  updatedAt: new Date().toISOString(),
};

export function getDeviceState(): DeviceState {
  return state;
}

export function setDeviceState(next: { buzzer: boolean; ack: boolean }): DeviceState {
  state = { buzzer: next.buzzer, ack: next.ack, updatedAt: new Date().toISOString() };
  return state;
}

export function ringBuzzer(): DeviceState {
  state = { buzzer: true, ack: false, updatedAt: new Date().toISOString() };
  return state;
}

export function ackBuzzer(): DeviceState {
  state = { buzzer: false, ack: true, updatedAt: new Date().toISOString() };
  return state;
}

export function resetBuzzer(): DeviceState {
  state = { buzzer: false, ack: false, updatedAt: new Date().toISOString() };
  return state;
}

// --- Admin-controlled device settings ---
async function ensureSettingsRow(): Promise<DeviceSettings> {
  const rows = await db.select().from(deviceSettingsTable).where(eq(deviceSettingsTable.id, SETTINGS_ID)).limit(1);
  if (rows[0]) return rows[0];
  const inserted = await db.insert(deviceSettingsTable).values({ id: SETTINGS_ID }).returning();
  return inserted[0]!;
}

export async function getDeviceSettings(): Promise<DeviceSettings> {
  return ensureSettingsRow();
}

export async function updateDeviceSettings(patch: Partial<DeviceSettings>): Promise<DeviceSettings> {
  await ensureSettingsRow();
  // Whitelist editable fields
  const allowed: Partial<DeviceSettings> = {};
  if (typeof patch.deviceName === "string" && patch.deviceName.trim()) allowed.deviceName = patch.deviceName.trim().slice(0, 60);
  if (typeof patch.enabled === "boolean") allowed.enabled = patch.enabled;
  if (typeof patch.buzzerPin === "number" && patch.buzzerPin >= 0 && patch.buzzerPin <= 16) allowed.buzzerPin = Math.floor(patch.buzzerPin);
  if (typeof patch.buttonPin === "number" && patch.buttonPin >= 0 && patch.buttonPin <= 16) allowed.buttonPin = Math.floor(patch.buttonPin);
  if (typeof patch.buzzerFrequencyHz === "number" && patch.buzzerFrequencyHz >= 200 && patch.buzzerFrequencyHz <= 5000) {
    allowed.buzzerFrequencyHz = Math.floor(patch.buzzerFrequencyHz);
  }
  if (typeof patch.beepOnMs === "number" && patch.beepOnMs >= 30 && patch.beepOnMs <= 5000) allowed.beepOnMs = Math.floor(patch.beepOnMs);
  if (typeof patch.beepOffMs === "number" && patch.beepOffMs >= 30 && patch.beepOffMs <= 5000) allowed.beepOffMs = Math.floor(patch.beepOffMs);
  if (typeof patch.pollIntervalMs === "number" && patch.pollIntervalMs >= 500 && patch.pollIntervalMs <= 60000) {
    allowed.pollIntervalMs = Math.floor(patch.pollIntervalMs);
  }
  if (typeof patch.alertPattern === "string" && ["continuous", "double", "sos"].includes(patch.alertPattern)) {
    allowed.alertPattern = patch.alertPattern;
  }
  // Reject if buzzer & button would share the same GPIO — this would set the
  // pin to OUTPUT and INPUT_PULLUP simultaneously and cause undefined behaviour
  // on the device.
  const current = await ensureSettingsRow();
  const finalBuzzer = allowed.buzzerPin ?? current.buzzerPin;
  const finalButton = allowed.buttonPin ?? current.buttonPin;
  if (finalBuzzer === finalButton) {
    throw new DeviceSettingsValidationError("Pin buzzer dan butang mestilah berlainan");
  }
  if (Object.keys(allowed).length === 0) return current;
  allowed.updatedAt = new Date();
  const updated = await db
    .update(deviceSettingsTable)
    .set(allowed)
    .where(eq(deviceSettingsTable.id, SETTINGS_ID))
    .returning();
  return updated[0]!;
}

export class DeviceSettingsValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeviceSettingsValidationError";
  }
}

export async function markDeviceSeen(): Promise<void> {
  // Make sure the singleton row exists before updating it, so the very first
  // firmware ping records a real lastSeenAt instead of a no-op update.
  await ensureSettingsRow();
  await db
    .update(deviceSettingsTable)
    .set({ lastSeenAt: new Date() })
    .where(eq(deviceSettingsTable.id, SETTINGS_ID));
}
