import { Router } from "express";
import admin from "firebase-admin";

const router = Router();

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: "https://smart-elderly-care-syste-63fc2-default-rtdb.asia-southeast1.firebasedatabase.app",
  });
}

const db = admin.database();

// GET state
router.get("/control", async (_req, res) => {
  const snap = await db.ref("device/control").once("value");
  res.json(snap.val() || { buzzer: false, ack: false });
});

// SET state (MAIN CONTROL)
router.post("/control", async (req, res) => {
  const newState = {
    buzzer: !!req.body?.buzzer,
    ack: !!req.body?.ack,
    updatedAt: Date.now(),
  };

  await db.ref("device/control").set(newState);

  res.json(newState);
});

// shortcuts
router.post("/control/ring", async (_req, res) => {
  const state = { buzzer: true, ack: false, updatedAt: Date.now() };
  await db.ref("device/control").set(state);
  res.json(state);
});

router.post("/control/ack", async (_req, res) => {
  const state = { buzzer: false, ack: true, updatedAt: Date.now() };
  await db.ref("device/control").set(state);
  res.json(state);
});

router.post("/control/reset", async (_req, res) => {
  const state = { buzzer: false, ack: false, updatedAt: Date.now() };
  await db.ref("device/control").set(state);
  res.json(state);
});

export default router;