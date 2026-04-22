import { pgTable, text, serial, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { workersTable } from "./workers";

export const customTasksTable = pgTable("custom_tasks", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  scheduledTime: text("scheduled_time").notNull(),
  taskType: text("task_type").notNull().default("custom"),
  assignedWorkerId: integer("assigned_worker_id").references(() => workersTable.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertCustomTaskSchema = createInsertSchema(customTasksTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCustomTask = z.infer<typeof insertCustomTaskSchema>;
export type CustomTask = typeof customTasksTable.$inferSelect;
