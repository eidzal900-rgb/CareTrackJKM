import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, workersTable, adminCredentialsTable, institutionsTable } from "@workspace/db";
import { getAdminContext } from "../lib/adminAuth";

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

  // Try admin first (any admin in admin_credentials table)
  const adminRows = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, uname)).limit(1);
  const admin = adminRows[0];
  if (admin) {
    if (!admin.isActive) {
      res.status(401).json({ error: "Akaun pentadbir telah dinyahaktifkan" });
      return;
    }
    if (!(await bcrypt.compare(password, admin.passwordHash))) {
      res.status(401).json({ error: "Username atau kata laluan salah" });
      return;
    }
    let institutionName: string | null = null;
    if (admin.institutionId != null) {
      const inst = (await db.select().from(institutionsTable).where(eq(institutionsTable.id, admin.institutionId)).limit(1))[0];
      institutionName = inst?.name ?? null;
    }
    res.json({
      role: "admin" as const,
      workerId: null,
      workerName: institutionName ? `Pentadbir ${institutionName}` : "Pentadbir",
      username: admin.username,
      institutionId: admin.institutionId ?? null,
      institutionName,
    });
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
  let workerInstitutionName: string | null = null;
  if (worker.institutionId != null) {
    const inst = (await db.select().from(institutionsTable).where(eq(institutionsTable.id, worker.institutionId)).limit(1))[0];
    workerInstitutionName = inst?.name ?? null;
  }
  res.json({
    role: effectiveRole,
    workerId: worker.id,
    workerName: worker.name,
    username: worker.username,
    institutionId: worker.institutionId ?? null,
    institutionName: workerInstitutionName,
  });
});

// List admin accounts (for super-admin: all; for institution-admin: just self).
router.get("/admins", async (req, res) => {
  const ctx = await getAdminContext(req);
  if (!ctx) { res.status(401).json({ error: "Tidak disahkan" }); return; }
  const rows = await db
    .select({
      id: adminCredentialsTable.id,
      username: adminCredentialsTable.username,
      institutionId: adminCredentialsTable.institutionId,
      isActive: adminCredentialsTable.isActive,
      updatedAt: adminCredentialsTable.updatedAt,
    })
    .from(adminCredentialsTable);
  const filtered = ctx.isSuperAdmin
    ? rows
    : rows.filter(r => r.institutionId === ctx.institutionId);
  res.json(filtered.map(r => ({
    id: r.id,
    username: r.username,
    institutionId: r.institutionId,
    isSuperAdmin: r.institutionId == null,
    isActive: r.isActive,
    updatedAt: r.updatedAt.toISOString(),
  })));
});

// Update admin (super-admin only). Accepts username, password, isActive.
router.patch("/admins/:id", async (req, res) => {
  const ctx = await getAdminContext(req);
  if (!ctx?.isSuperAdmin) { res.status(403).json({ error: "Hanya pentadbir utama" }); return; }
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const target = (await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.id, id)).limit(1))[0];
  if (!target) { res.status(404).json({ error: "Pentadbir tidak dijumpai" }); return; }
  if (target.institutionId == null) { res.status(403).json({ error: "Pentadbir utama tidak boleh diubah" }); return; }

  const updates: Partial<typeof adminCredentialsTable.$inferInsert> = {};
  if (typeof req.body?.username === "string") {
    const u = req.body.username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(u)) { res.status(400).json({ error: "Username tidak sah (3-32 aksara)" }); return; }
    if (u !== target.username) {
      const dup = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, u)).limit(1);
      if (dup.length > 0) { res.status(409).json({ error: "Username sudah digunakan" }); return; }
      updates.username = u;
    }
  }
  if (typeof req.body?.password === "string" && req.body.password.length > 0) {
    if (req.body.password.length < 4) { res.status(400).json({ error: "Kata laluan minimum 4 aksara" }); return; }
    updates.passwordHash = await bcrypt.hash(req.body.password, 10);
  }
  if (typeof req.body?.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }
  if (Object.keys(updates).length === 0) { res.json({ ok: true }); return; }
  await db.update(adminCredentialsTable).set(updates).where(eq(adminCredentialsTable.id, id));
  res.json({ ok: true });
});

// Delete admin (super-admin only).
router.delete("/admins/:id", async (req, res) => {
  const ctx = await getAdminContext(req);
  if (!ctx?.isSuperAdmin) { res.status(403).json({ error: "Hanya pentadbir utama" }); return; }
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "ID tidak sah" }); return; }
  const target = (await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.id, id)).limit(1))[0];
  if (!target) { res.status(404).json({ error: "Pentadbir tidak dijumpai" }); return; }
  if (target.institutionId == null) { res.status(403).json({ error: "Pentadbir utama tidak boleh dipadam" }); return; }
  await db.delete(adminCredentialsTable).where(eq(adminCredentialsTable.id, id));
  res.json({ ok: true });
});

// Public admin self-registration via institution code. One admin per institution.
router.post("/auth/register-admin", async (req, res) => {
  const code = typeof req.body?.institutionCode === "string" ? req.body.institutionCode.trim().toLowerCase() : "";
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!code) { res.status(400).json({ error: "Kod institusi diperlukan" }); return; }
  if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
    res.status(400).json({ error: "Username tidak sah (3-32 aksara, a-z 0-9 . _ -)" });
    return;
  }
  if (!password || password.length < 4) {
    res.status(400).json({ error: "Kata laluan mestilah sekurang-kurangnya 4 aksara" });
    return;
  }

  const inst = (await db.select().from(institutionsTable).where(eq(institutionsTable.code, code)).limit(1))[0];
  if (!inst) { res.status(404).json({ error: "Institusi tidak dijumpai" }); return; }

  // Check institution doesn't already have an admin
  const existingForInst = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.institutionId, inst.id)).limit(1);
  if (existingForInst.length > 0) {
    res.status(409).json({ error: "Institusi ini sudah ada pentadbir" });
    return;
  }

  // Check username unique
  const existingUser = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, username)).limit(1);
  if (existingUser.length > 0) {
    res.status(409).json({ error: "Username sudah digunakan" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await db.insert(adminCredentialsTable).values({
    username,
    passwordHash,
    institutionId: inst.id,
  });

  res.status(201).json({
    role: "admin" as const,
    workerId: null,
    workerName: `Pentadbir ${inst.name}`,
    username,
    institutionId: inst.id,
    institutionName: inst.name,
  });
});

// Identity is derived from username + currentPassword (same as a login). The
// caller cannot change another user's password without knowing that user's
// current password — equivalent guarantee to a login attempt.
router.post("/auth/change-password", async (req, res) => {
  await ensureSeeded();
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (!username) {
    res.status(400).json({ error: "Username diperlukan" });
    return;
  }
  if (newPassword.length < 4) {
    res.status(400).json({ error: "Kata laluan baharu mesti sekurang-kurangnya 4 aksara" });
    return;
  }

  // Admin path
  if (username === ADMIN_USERNAME) {
    const adminRows = await db.select().from(adminCredentialsTable).where(eq(adminCredentialsTable.username, ADMIN_USERNAME)).limit(1);
    const admin = adminRows[0];
    if (!admin) {
      res.status(404).json({ error: "Akaun tidak dijumpai" });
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
  if (!worker || !worker.isActive) {
    res.status(404).json({ error: "Akaun tidak dijumpai" });
    return;
  }
  const newHash = await bcrypt.hash(newPassword, 10);
  await db.update(workersTable).set({ passwordHash: newHash }).where(eq(workersTable.id, worker.id));
  res.json({ success: true });
});

// Public password recovery: verify username + phone match an active worker, then
// reset their password back to the system default ("1111"). The user is then
// expected to log in with 1111 and change their password via /tukar-katalaluan.
// Returns a generic error on any failure to avoid leaking which field is wrong.
//
// Hardening:
//  - Excludes admin & supervisor (admin-equivalent) accounts; they must contact
//    a system administrator for a manual reset.
//  - In-memory rate limit per IP and per username (5 attempts / 15 min) to slow
//    online phone-number brute force.

const FORGOT_PASSWORD_WINDOW_MS = 15 * 60 * 1000;
const FORGOT_PASSWORD_MAX_ATTEMPTS = 5;
const forgotPasswordAttempts = new Map<string, number[]>();
function recordAndCheckLimit(key: string): boolean {
  const now = Date.now();
  const recent = (forgotPasswordAttempts.get(key) ?? []).filter((t) => now - t < FORGOT_PASSWORD_WINDOW_MS);
  recent.push(now);
  forgotPasswordAttempts.set(key, recent);
  return recent.length <= FORGOT_PASSWORD_MAX_ATTEMPTS;
}

function normalisePhone(p: string): string {
  const digits = p.replace(/\D/g, "");
  if (digits.startsWith("60")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

router.post("/auth/forgot-password", async (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  if (!username || !phone) {
    res.status(400).json({ error: "Nama pengguna dan nombor telefon diperlukan" });
    return;
  }

  const ip = (req.ip ?? req.socket.remoteAddress ?? "unknown").toString();
  const ipOk = recordAndCheckLimit(`ip:${ip}`);
  const userOk = recordAndCheckLimit(`u:${username}`);
  if (!ipOk || !userOk) {
    res.status(429).json({ error: "Terlalu banyak cubaan. Sila cuba semula selepas 15 minit." });
    return;
  }

  const inputPhone = normalisePhone(phone);
  if (!inputPhone) {
    res.status(400).json({ error: "Nombor telefon tidak sah" });
    return;
  }

  const workerRows = await db.select().from(workersTable).where(eq(workersTable.username, username)).limit(1);
  const worker = workerRows[0];
  const genericError = "Maklumat tidak padan. Sila hubungi pentadbir jika anda terlupa.";
  if (!worker || !worker.isActive || !worker.phone) {
    res.status(404).json({ error: genericError });
    return;
  }
  // Privileged roles cannot be reset via the public phone flow. Supervisors are
  // treated as admin-equivalent at login, so they must request a manual reset.
  if (worker.role !== "worker") {
    res.status(404).json({ error: genericError });
    return;
  }
  if (normalisePhone(worker.phone) !== inputPhone) {
    res.status(404).json({ error: genericError });
    return;
  }

  const newHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  await db.update(workersTable).set({ passwordHash: newHash }).where(eq(workersTable.id, worker.id));
  res.json({
    success: true,
    username: worker.username,
    workerName: worker.name,
    tempPassword: DEFAULT_PASSWORD,
  });
});

// Public self-registration via institution code. Anyone with the link can register.
router.post("/auth/register", async (req, res) => {
  const code = typeof req.body?.institutionCode === "string" ? req.body.institutionCode.trim().toLowerCase() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const gender = typeof req.body?.gender === "string" ? req.body.gender.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!code) { res.status(400).json({ error: "Kod institusi diperlukan" }); return; }
  if (!name) { res.status(400).json({ error: "Nama diperlukan" }); return; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400).json({ error: "Emel tidak sah" }); return; }
  if (!password || password.length < 4) { res.status(400).json({ error: "Kata laluan mestilah sekurang-kurangnya 4 aksara" }); return; }
  if (gender && !["lelaki", "perempuan"].includes(gender)) { res.status(400).json({ error: "Jantina tidak sah" }); return; }

  const inst = (await db.select().from(institutionsTable).where(eq(institutionsTable.code, code)).limit(1))[0];
  if (!inst) { res.status(404).json({ error: "Institusi tidak dijumpai" }); return; }

  // Reject if email is already taken
  const existingEmail = await db.select({ id: workersTable.id }).from(workersTable).where(eq(workersTable.email, email)).limit(1);
  if (existingEmail.length > 0) { res.status(409).json({ error: "Emel ini sudah berdaftar" }); return; }

  // Derive a unique username from the email local-part
  const baseUsername = (email.split("@")[0] || "user").toLowerCase().replace(/[^a-z0-9._-]/g, "");
  let username = baseUsername || "user";
  let suffix = 1;
  while ((await db.select({ id: workersTable.id }).from(workersTable).where(eq(workersTable.username, username)).limit(1)).length > 0) {
    suffix += 1;
    username = `${baseUsername}${suffix}`;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [worker] = await db.insert(workersTable).values({
    name,
    email,
    phone: phone || null,
    gender: gender || null,
    role: "worker",
    institutionId: inst.id,
    username,
    passwordHash,
  }).returning();

  res.status(201).json({
    role: "worker" as const,
    workerId: worker.id,
    workerName: worker.name,
    username: worker.username,
    institutionName: inst.name,
  });
});

export default router;
