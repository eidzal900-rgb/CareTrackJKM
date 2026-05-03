import { Router } from "express";
import { db, announcementsTable, workersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { CreateAnnouncementBody } from "@workspace/api-zod";
import { sendPushToAudience } from "../lib/expoPush";
import { requireAdmin } from "../lib/adminAuth";

const router = Router();

function shape(a: typeof announcementsTable.$inferSelect) {
  return { ...a, createdAt: a.createdAt.toISOString() };
}

router.get("/announcements", async (req, res) => {
  const forWorkerId = req.query.forWorkerId ? parseInt(req.query.forWorkerId as string) : null;
  const all = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.createdAt));

  if (forWorkerId && !isNaN(forWorkerId)) {
    const [worker] = await db.select().from(workersTable).where(eq(workersTable.id, forWorkerId));
    const filtered = all.filter(a => {
      if (a.audience === "all") return true;
      if (a.audience === "current_shift") return !!worker?.isOnline;
      if (a.audience === "workers") return worker?.role === "worker";
      if (a.audience === "nurses") return worker?.role === "nurse";
      return false;
    });
    res.json(filtered.map(shape));
    return;
  }

  res.json(all.map(shape));
});

router.post("/announcements", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const body = CreateAnnouncementBody.parse(req.body);
  const [a] = await db.insert(announcementsTable).values({
    title: body.title,
    body: body.body,
    audience: body.audience,
  }).returning();

  // Fire-and-forget push notification
  void sendPushToAudience(body.audience as any, {
    title: `Pengumuman: ${a.title}`,
    body: a.body.length > 140 ? a.body.slice(0, 137) + "..." : a.body,
    data: { kind: "announcement", id: a.id },
  });

  res.status(201).json(shape(a));
});

router.delete("/announcements/:id", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(announcementsTable).where(eq(announcementsTable.id, id));
  res.status(204).send();
});

export default router;
