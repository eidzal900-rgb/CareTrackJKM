import { Router } from "express";
import { db, pushTokensTable, workersTable, adminCredentialsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/push/register", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const requestedRole = typeof req.body?.role === "string" ? req.body.role.trim() : "";
  const workerIdRaw = req.body?.workerId;
  const workerId =
    typeof workerIdRaw === "number" && Number.isFinite(workerIdRaw) ? workerIdRaw : null;
  const platform = typeof req.body?.platform === "string" ? req.body.platform : null;

  if (!token || !requestedRole) {
    res.status(400).json({ error: "token, role diperlukan" });
    return;
  }

  // Server-side identity verification — never trust client-provided role.
  let verifiedUsername = "";
  let verifiedRole = "";
  let verifiedWorkerId: number | null = null;

  if (requestedRole === "admin") {
    const adminHeader = req.header("x-admin-username");
    if (typeof adminHeader === "string" && adminHeader.trim()) {
      const u = adminHeader.trim().toLowerCase();
      const rows = await db
        .select()
        .from(adminCredentialsTable)
        .where(eq(adminCredentialsTable.username, u))
        .limit(1);
      if (rows[0]) {
        verifiedUsername = u;
        verifiedRole = "admin";
      }
    }
    if (!verifiedRole) {
      res.status(401).json({ error: "Pendaftaran admin perlu pengesahan" });
      return;
    }
  } else {
    if (!workerId) {
      res.status(400).json({ error: "workerId diperlukan untuk pekerja" });
      return;
    }
    const rows = await db
      .select()
      .from(workersTable)
      .where(eq(workersTable.id, workerId))
      .limit(1);
    const w = rows[0];
    if (!w || !w.isActive) {
      res.status(401).json({ error: "Pekerja tidak sah" });
      return;
    }
    verifiedWorkerId = w.id;
    verifiedUsername = (w.email || `worker-${w.id}`).split("@")[0].toLowerCase();
    verifiedRole = w.role;
  }

  await db
    .insert(pushTokensTable)
    .values({
      token,
      username: verifiedUsername,
      role: verifiedRole,
      workerId: verifiedWorkerId,
      platform,
    })
    .onConflictDoUpdate({
      target: pushTokensTable.token,
      set: {
        username: verifiedUsername,
        role: verifiedRole,
        workerId: verifiedWorkerId,
        platform,
        updatedAt: new Date(),
      },
    });
  res.json({ success: true });
});

router.post("/push/unregister", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token) {
    res.status(400).json({ error: "token diperlukan" });
    return;
  }
  await db.delete(pushTokensTable).where(eq(pushTokensTable.token, token));
  res.json({ success: true });
});

export default router;
