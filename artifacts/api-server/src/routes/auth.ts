import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, workersTable, adminCredentialsTable } from "@workspace/db";

const router: IRouter = Router();

const ADMIN_USERNAME = "admin";
const DEFAULT_PASSWORD = "1111";

async function ensureAdminSeeded() {
  const existing = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, ADMIN_USERNAME)).limit(1);
  if (existing.length === 0) {
    const hash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
    await db.insert(adminCredentialsTable).values({ username: ADMIN_USERNAME, passwordHash: hash });
  }
}

async function ensureWorkerPasswordsSeeded() {
  const workers = await db.select().from(workersTable);
  const defaultHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  for (const w of workers) {
    if (!w.passwordHash) {
      await db.update(workersTable).set({ passwordHash: defaultHash }).where(eq(workersTable.id, w.id));
    }
  }
}

let seedPromise: Promise<void> | null = null;
async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      await ensureAdminSeeded();
      await ensureWorkerPasswordsSeeded();
    })();
  }
  return seedPromise;
}

router.post("/auth/login", async (req, res) => {
  await ensureSeeded();
  const username = typeof req.body?.username === "string" ? req.body.username : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!username.trim() || !password) {
    res.status(400).json({ error: "Username dan kata laluan diperlukan" });
    return;
  }
  const uname = username.trim().toLowerCase();

  // Try admin first
  if (uname === ADMIN_USERNAME) {
    const adminRows = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, ADMIN_USERNAME)).limit(1);
    const admin = adminRows[0];
    if (admin && (await bcrypt.compare(password, admin.passwordHash))) {
      res.json({ role: "admin" as const, workerId: null, workerName: "Pentadbir", username: ADMIN_USERNAME });
      return;
    }
    res.status(401).json({ error: "Username atau kata laluan salah" });
    return;
  }

  // Worker / nurse / supervisor login
  const workerRows = await db.select().from(workersTable).where(eq(workersTable.username, uname)).limit(1);
  const worker = workerRows[0];
  if (!worker || !worker.passwordHash || !worker.isActive) {
    res.status(401).json({ error: "Username atau kata laluan salah" });
    return;
  }
  const ok = await bcrypt.compare(password, worker.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Username atau kata laluan salah" });
    return;
  }
  // Supervisors are treated as admin
  const effectiveRole: "admin" | "worker" = worker.role === "supervisor" ? "admin" : "worker";
  res.json({
    role: effectiveRole,
    workerId: worker.id,
    workerName: worker.name,
    username: worker.username,
  });
});

// Identity is derived from username + currentPassword (same as a login). The
// caller cannot change another user's password without knowing that user's
// current password — equivalent guarantee to a login attempt.
router.post("/auth/change-password", async (req, res) => {
  await ensureSeeded();
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (!username || !currentPassword) {
    res.status(400).json({ error: "Username dan kata laluan semasa diperlukan" });
    return;
  }
  if (newPassword.length < 4) {
    res.status(400).json({ error: "Kata laluan baharu mesti sekurang-kurangnya 4 aksara" });
    return;
  }
  if (newPassword === currentPassword) {
    res.status(400).json({ error: "Kata laluan baharu mestilah berbeza dari kata laluan semasa" });
    return;
  }

  // Admin path
  if (username === ADMIN_USERNAME) {
    const adminRows = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, ADMIN_USERNAME)).limit(1);
    const admin = adminRows[0];
    if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
      res.status(401).json({ error: "Kata laluan semasa salah" });
      return;
    }
    const newHash = await bcrypt.hash(newPassword, 10);
    await db.update(adminCredentialsTable).set({ passwordHash: newHash }).where(eq(adminCredentialsTable.username, ADMIN_USERNAME));
    res.json({ success: true });
    return;
  }

  // Worker path — look up by username
  const workerRows = await db.select().from(workersTable).where(eq(workersTable.username, username)).limit(1);
  const worker = workerRows[0];
  if (!worker || !worker.passwordHash || !worker.isActive) {
    res.status(401).json({ error: "Kata laluan semasa salah" });
    return;
  }
  const ok = await bcrypt.compare(currentPassword, worker.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Kata laluan semasa salah" });
    return;
  }
  const newHash = await bcrypt.hash(newPassword, 10);
  await db.update(workersTable).set({ passwordHash: newHash }).where(eq(workersTable.id, worker.id));
  res.json({ success: true });
});

export default router;
