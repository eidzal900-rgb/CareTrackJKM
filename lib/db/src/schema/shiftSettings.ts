import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const shiftSettingsTable = pgTable("shift_settings", {
  id: serial("id").primaryKey(),
  morningStart: text("morning_start").notNull().default("07:00"),
  morningEnd: text("morning_end").notNull().default("16:00"),
  afternoonStart: text("afternoon_start").notNull().default("13:00"),
  afternoonEnd: text("afternoon_end").notNull().default("22:00"),
  nightStart: text("night_start").notNull().default("22:00"),
  nightEnd: text("night_end").notNull().default("07:00"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ShiftSettings = typeof shiftSettingsTable.$inferSelect;
