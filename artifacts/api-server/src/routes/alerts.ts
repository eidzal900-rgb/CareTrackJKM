import { Router } from "express";
import { listAlerts, dismissAlert, clearAllAlerts } from "../lib/alerts";

const router = Router();

router.get("/alerts", (req, res) => {
  const workerIdRaw = req.query.workerId;
  const workerId = workerIdRaw ? parseInt(String(workerIdRaw)) : undefined;
  res.json(listAlerts(Number.isNaN(workerId) ? undefined : workerId));
});

router.post("/alerts/:id/dismiss", (req, res) => {
  const ok = dismissAlert(req.params.id);
  if (!ok) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ ok: true });
});

router.post("/alerts/clear", (_req, res) => {
  clearAllAlerts();
  res.json({ ok: true });
});

export default router;
