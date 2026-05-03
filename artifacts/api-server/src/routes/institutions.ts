import { Router } from "express";
import { db, institutionsTable, workersTable, adminCredentialsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { getAdminContext, requireAdmin } from "../lib/adminAuth";

const router: ReturnType<typeof Router> = Router();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40) || "institusi";
}

async function deriveUniqueCode(name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let suffix = 1;
  while (true) {
    const existing = await db
      .select({ id: institutionsTable.id })
      .from(institutionsTable)
      .where(eq(institutionsTable.code, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

// PUBLIC: list institutions (used by /daftar page so users can pick).
// If called by a non-super admin, only their own institution is returned.
router.get("/institutions", async (req, res) => {
  const ctx = await getAdminContext(req);
  let query = db
    .select({ id: institutionsTable.id, name: institutionsTable.name, code: institutionsTable.code })
    .from(institutionsTable)
    .$dynamic();
  if (ctx && !ctx.isSuperAdmin && ctx.institutionId != null) {
    query = query.where(eq(institutionsTable.id, ctx.institutionId));
  }
  const rows = await query.orderBy(institutionsTable.name);
  res.json(rows);
});

// PUBLIC: lookup an institution by its code (used by /daftar/:code to confirm name).
router.get("/institutions/by-code/:code", async (req, res) => {
  const code = String(req.params.code || "").trim().toLowerCase();
  if (!code) { res.status(400).json({ error: "Kod tidak sah" }); return; }
  const rows = await db
    .select({ id: institutionsTable.id, name: institutionsTable.name, code: institutionsTable.code })
    .from(institutionsTable)
    .where(eq(institutionsTable.code, code))
    .limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Institusi tidak dijumpai" }); return; }
  res.json(rows[0]);
});

// ADMIN: create institution (super admin only)
router.post("/institutions", async (req, res) => {
  const ctx = await getAdminContext(req);
  if (!ctx) { res.status(401).json({ error: "Tidak disahkan" }); return; }
  if (!ctx.isSuperAdmin) { res.status(403).json({ error: "Hanya pentadbir utama boleh tambah institusi" }); return; }
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name) { res.status(400).json({ error: "Nama institusi diperlukan" }); return; }
  if (name.length > 120) { res.status(400).json({ error: "Nama terlalu panjang (maks 120 aksara)" }); return; }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = await deriveUniqueCode(name);
    try {
      const [row] = await db.insert(institutionsTable).values({ name, code }).returning();
      res.status(201).json(row);
      return;
    } catch (err: any) {
      if (err?.code === "23505" && attempt < 4) continue;
      throw err;
    }
  }
});

// ADMIN: delete institution (super admin only)
router.delete("/institutions/:id", async (req, res) => {
  const ctx = await getAdminContext(req);
  if (!ctx) { res.status(401).json({ error: "Tidak disahkan" }); return; }
  if (!ctx.isSuperAdmin) { res.status(403).json({ error: "Hanya pentadbir utama boleh padam institusi" }); return; }
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const result = await db.delete(institutionsTable).where(eq(institutionsTable.id, id)).returning();
  if (!result[0]) { res.status(404).json({ error: "Tidak dijumpai" }); return; }
  res.json({ ok: true });
});

// ADMIN: stats for an institution — workers + admin presence
router.get("/institutions/:id/stats", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const [wRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(workersTable)
    .where(eq(workersTable.institutionId, id));
  const [aRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(adminCredentialsTable)
    .where(eq(adminCredentialsTable.institutionId, id));
  res.json({ workerCount: wRow?.count ?? 0, adminCount: aRow?.count ?? 0 });
});

export default router;
