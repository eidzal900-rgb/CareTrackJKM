import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const deviceSettingsTable = pgTable("device_settings", {
  id: serial("id").primaryKey(),
  deviceName: text("device_name").notNull().default("Stesen Penjagaan 1"),
  enabled: boolean("enabled").notNull().default(true),
  buzzerPin: integer("buzzer_pin").notNull().default(14),
  buttonPin: integer("button_pin").notNull().default(0),
  buzzerFrequencyHz: integer("buzzer_frequency_hz").notNull().default(1200),
  beepOnMs: integer("beep_on_ms").notNull().default(120),
  beepOffMs: integer("beep_off_ms").notNull().default(120),
  pollIntervalMs: integer("poll_interval_ms").notNull().default(1500),
  alertPattern: text("alert_pattern").notNull().default("continuous"),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const updateDeviceSettingsSchema = createInsertSchema(deviceSettingsTable)
  .omit({ id: true, updatedAt: true, lastSeenAt: true })
  .partial();
export type UpdateDeviceSettings = z.infer<typeof updateDeviceSettingsSchema>;
export type DeviceSettings = typeof deviceSettingsTable.$inferSelect;
