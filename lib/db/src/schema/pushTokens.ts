import { pgTable, text, serial, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const pushTokensTable = pgTable(
  "push_tokens",
  {
    id: serial("id").primaryKey(),
    workerId: integer("worker_id"),
    username: text("username").notNull(),
    role: text("role").notNull(),
    token: text("token").notNull(),
    platform: text("platform"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenUq: uniqueIndex("push_tokens_token_uq").on(t.token),
  }),
);

export type PushToken = typeof pushTokensTable.$inferSelect;
