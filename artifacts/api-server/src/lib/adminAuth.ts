import type { Request, Response } from "express";
import { db, adminCredentialsTable, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const adminUsername = req.header("x-admin-username");
  if (typeof adminUsername === "string" && adminUsername.trim()) {
    const rows = await db
      .select()
      .from(adminCredentialsTable)
      .where(eq(adminCredentialsTable.username, adminUsername.trim().toLowerCase()))
      .limit(1);
    if (rows[0]) return true;
  }
  const rawId = req.header("x-worker-id");
  const workerId = rawId ? Number(rawId) : NaN;
  if (!Number.isInteger(workerId) || workerId <= 0) {
    res.status(401).json({ error: "Tidak disahkan" });
    return false;
  }
  const rows = await db.select().from(workersTable).where(eq(workersTable.id, workerId)).limit(1);
  const w = rows[0];
  if (!w || !w.isActive) {
    res.status(401).json({ error: "Tidak disahkan" });
    return false;
  }
  if (w.role !== "admin" && w.role !== "supervisor") {
    res.status(403).json({ error: "Akses ditolak — hanya pentadbir/penyelia" });
    return false;
  }
  return true;
}

export async function isValidAdmin(adminUsername: string | undefined): Promise<boolean> {
  if (!adminUsername || typeof adminUsername !== "string") return false;
  const u = adminUsername.trim().toLowerCase();
  if (!u) return false;
  const rows = await db
    .select()
    .from(adminCredentialsTable)
    .where(eq(adminCredentialsTable.username, u))
    .limit(1);
  return rows.length > 0;
}

export async function isValidWorker(workerId: number): Promise<boolean> {
  if (!Number.isInteger(workerId) || workerId <= 0) return false;
  const rows = await db.select().from(workersTable).where(eq(workersTable.id, workerId)).limit(1);
  return !!rows[0]?.isActive;
}
