import { Router } from "express";

const router = Router();

let deviceState = {
  buzzer: false,
  ack: false,
};

router.get("/control", (_req, res) => {
  res.json(deviceState);
});

router.post("/control", (req, res) => {
  const buzzer = !!req.body?.buzzer;
  const ack = !!req.body?.ack;
  deviceState = { buzzer, ack };
  res.json(deviceState);
});

router.post("/control/reset", (_req, res) => {
  deviceState = { buzzer: false, ack: false };
  res.json(deviceState);
});

export default router;
