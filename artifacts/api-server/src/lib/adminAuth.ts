import type { Request, Response } from "express";
import { db, adminCredentialsTable, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AdminContext {
  username: string;
  institutionId: number | null;
  isSuperAdmin: boolean;
  workerId: number | null;
}

export async function getAdminContext(req: Request): Promise<AdminContext | null> {
  const adminUsername = req.header("x-admin-username");
  if (typeof adminUsername === "string" && adminUsername.trim()) {
    const u = adminUsername.trim().toLowerCase();
    const rows = await db
      .select()
      .from(adminCredentialsTable)
      .where(eq(adminCredentialsTable.username, u))
      .limit(1);
    const row = rows[0];
    if (row) {
      return {
        username: row.username,
        institutionId: row.institutionId ?? null,
        isSuperAdmin: row.institutionId == null,
        workerId: null,
      };
    }
  }
  const rawId = req.header("x-worker-id");
  const workerId = rawId ? Number(rawId) : NaN;
  if (!Number.isInteger(workerId) || workerId <= 0) return null;
  const rows = await db.select().from(workersTable).where(eq(workersTable.id, workerId)).limit(1);
  const w = rows[0];
  if (!w || !w.isActive) return null;
  if (w.role !== "admin" && w.role !== "supervisor") return null;
  return {
    username: w.username ?? `worker-${w.id}`,
    institutionId: w.institutionId ?? null,
    isSuperAdmin: false,
    workerId: w.id,
  };
}

export async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const ctx = await getAdminContext(req);
  if (!ctx) {
    if (req.header("x-worker-id") || req.header("x-admin-username")) {
      res.status(403).json({ error: "Akses ditolak" });
    } else {
      res.status(401).json({ error: "Tidak disahkan" });
    }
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
