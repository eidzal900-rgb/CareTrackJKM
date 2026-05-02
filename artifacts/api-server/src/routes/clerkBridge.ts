import { Router } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: ReturnType<typeof Router> = Router();

function shapeWorker(w: typeof workersTable.$inferSelect) {
  return {
    role: w.role === "supervisor" || w.role === "admin" ? "admin" : "worker",
    workerId: w.id,
    workerName: w.name,
    username: w.username,
  };
}

router.post("/auth/clerk-bridge", async (req, res) => {
  const auth = getAuth(req);
  const clerkUserId = auth?.userId;
  if (!clerkUserId) {
    return res.status(401).json({ error: "Tidak disahkan oleh Clerk" });
  }

  let user;
  try {
    user = await clerkClient.users.getUser(clerkUserId);
  } catch (err) {
    req.log?.error({ err }, "clerk-bridge: failed to fetch Clerk user");
    return res.status(500).json({ error: "Gagal mendapatkan maklumat pengguna Clerk" });
  }

  const emails = (user.emailAddresses ?? [])
    .map((e) => e.emailAddress?.toLowerCase())
    .filter((e): e is string => !!e);

  if (emails.length === 0) {
    return res.status(400).json({ error: "Akaun Google tiada email" });
  }

  // 1) Match by clerk_user_id (already linked)
  const linked = await db
    .select()
    .from(workersTable)
    .where(eq(workersTable.clerkUserId, clerkUserId))
    .limit(1);
  if (linked[0]) {
    if (!linked[0].isActive) {
      return res.status(403).json({ error: "Akaun anda tidak aktif" });
    }
    return res.json(shapeWorker(linked[0]));
  }

  // 2) Match by email (auto-link on first Google sign-in)
  for (const email of emails) {
    const found = await db
      .select()
      .from(workersTable)
      .where(eq(workersTable.email, email))
      .limit(1);
    if (found[0]) {
      if (!found[0].isActive) {
        return res.status(403).json({ error: "Akaun anda tidak aktif" });
      }
      await db
        .update(workersTable)
        .set({ clerkUserId })
        .where(eq(workersTable.id, found[0].id));
      return res.json(shapeWorker({ ...found[0], clerkUserId }));
    }
  }

  // Admin login is intentionally NOT supported via Google.
  // Admin must use username + password to avoid privilege escalation
  // via Google accounts whose email happens to match "admin"-like patterns.
  return res.status(403).json({
    error:
      "Akaun Google ini tidak dikaitkan dengan mana-mana pekerja. Sila log masuk dengan nama pengguna terlebih dahulu, atau hubungi pentadbir.",
  });
});

export default router;
