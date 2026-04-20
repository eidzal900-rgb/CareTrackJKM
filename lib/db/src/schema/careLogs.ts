import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { workersTable } from "./workers";

export const careLogsTable = pgTable("care_logs", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id),
  workerId: integer("worker_id").references(() => workersTable.id),
  activityType: text("activity_type").notNull(),
  activityLabel: text("activity_label").notNull(),
  status: text("status").notNull().default("completed"),
  notes: text("notes"),
  loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCareLogSchema = createInsertSchema(careLogsTable).omit({ id: true, createdAt: true });
export type InsertCareLog = z.infer<typeof insertCareLogSchema>;
export type CareLog = typeof careLogsTable.$inferSelect;
