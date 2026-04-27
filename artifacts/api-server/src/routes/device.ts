import { Router } from "express";

const router = Router();

let deviceState = {
  buzzer: false,
  ack: false,
  updatedAt: new Date().toISOString(),
};

router.get("/", (_req, res) => {
  res.json({ ok: true });
});

router.get("/control", (_req, res) => {
  res.json(deviceState);
});

router.post("/control", (req, res) => {
  const buzzer = !!req.body?.buzzer;
  const ack = !!req.body?.ack;
  deviceState = { buzzer, ack, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

router.post("/control/ring", (_req, res) => {
  deviceState = { buzzer: true, ack: false, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

router.post("/control/ack", (_req, res) => {
  deviceState = { buzzer: false, ack: true, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

router.post("/control/reset", (_req, res) => {
  deviceState = { buzzer: false, ack: false, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

export default router;
