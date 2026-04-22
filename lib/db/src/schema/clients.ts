import { pgTable, text, serial, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { workersTable } from "./workers";

export const clientsTable = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  icNumber: text("ic_number"),
  dateOfBirth: text("date_of_birth"),
  gender: text("gender"),
  diagnosis: text("diagnosis"),
  roomNumber: text("room_number"),
  assignedWorkerId: integer("assigned_worker_id").references(() => workersTable.id),
  assignedNurseId: integer("assigned_nurse_id").references(() => workersTable.id),
  medicationOption: text("medication_option").notNull().default("option1"),
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertClientSchema = createInsertSchema(clientsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clientsTable.$inferSelect;
