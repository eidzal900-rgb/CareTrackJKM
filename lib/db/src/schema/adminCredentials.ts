import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { institutionsTable } from "./institutions";

export const adminCredentialsTable = pgTable("admin_credentials", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  institutionId: integer("institution_id").references(() => institutionsTable.id, { onDelete: "set null" }).unique(),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type AdminCredential = typeof adminCredentialsTable.$inferSelect;
