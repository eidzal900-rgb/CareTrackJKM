import { Router } from "express";
import { db, institutionsTable, workersTable, adminCredentialsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router: ReturnType<typeof Router> = Router();

// Same admin gate as aggregate report (header-based, matches app's threat model).
async function requireAdmin(req: any, res: any): Promise<boolean> {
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
// Returns only id/name/code — no sensitive data.
router.get("/institutions", async (_req, res) => {
  const rows = await db
    .select({ id: institutionsTable.id, name: institutionsTable.name, code: institutionsTable.code })
    .from(institutionsTable)
    .orderBy(institutionsTable.name);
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

// ADMIN: create institution
router.post("/institutions", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name) { res.status(400).json({ error: "Nama institusi diperlukan" }); return; }
  if (name.length > 120) { res.status(400).json({ error: "Nama terlalu panjang (maks 120 aksara)" }); return; }

  // Retry on unique-violation to handle the rare race window where two
  // concurrent creates derive the same code between check and insert.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = await deriveUniqueCode(name);
    try {
      const [row] = await db.insert(institutionsTable).values({ name, code }).returning();
      res.status(201).json(row);
      return;
    } catch (err: any) {
      // Postgres unique_violation = 23505. Re-derive and retry.
      if (err?.code === "23505" && attempt < 4) continue;
      throw err;
    }
  }
});

// ADMIN: delete institution. Workers under it have institution_id set to NULL by FK.
router.delete("/institutions/:id", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const result = await db.delete(institutionsTable).where(eq(institutionsTable.id, id)).returning();
  if (!result[0]) { res.status(404).json({ error: "Tidak dijumpai" }); return; }
  res.json({ ok: true });
});

// ADMIN: count workers per institution (handy for the admin page)
router.get("/institutions/:id/stats", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(workersTable)
    .where(eq(workersTable.institutionId, id));
  res.json({ workerCount: rows[0]?.count ?? 0 });
});

export default router;
