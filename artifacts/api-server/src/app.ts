import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { db, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const app: Express = express();
let deviceState = {
  buzzer: false,
  ack: false,
  updatedAt: new Date().toISOString(),
};

async function notifyCurrentShiftWorkers(message: string) {
  const workers = await db.select().from(workersTable).where(eq(workersTable.isOnline, true));
  for (const worker of workers) {
    logger.info({
      workerId: worker.id,
      workerName: worker.name,
      role: worker.role,
      message,
    }, "shift notification");
  }
}

async function ringDeviceForTask(taskName: string, scheduledTime: string) {
  deviceState = {
    buzzer: true,
    ack: false,
    updatedAt: new Date().toISOString(),
  };
  logger.info({ taskName, scheduledTime }, "device buzzer triggered");
}

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/device", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/device/control", (_req, res) => {
  res.json(deviceState);
});

app.post("/api/device/control", (req, res) => {
  const buzzer = !!req.body?.buzzer;
  const ack = !!req.body?.ack;
  deviceState = { buzzer, ack, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

app.post("/api/device/control/ring", (_req, res) => {
  deviceState = { buzzer: true, ack: false, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

app.post("/api/device/control/ack", (_req, res) => {
  deviceState = { buzzer: false, ack: true, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

app.post("/api/device/control/reset", (_req, res) => {
  deviceState = { buzzer: false, ack: false, updatedAt: new Date().toISOString() };
  res.json(deviceState);
});

app.post("/api/tasks/trigger", async (req, res) => {
  const taskName = String(req.body?.taskName ?? "");
  const scheduledTime = String(req.body?.scheduledTime ?? "");
  if (!taskName || !scheduledTime) {
    res.status(400).json({ error: "taskName and scheduledTime required" });
    return;
  }
  await notifyCurrentShiftWorkers(`Tugasan bermula: ${taskName} (${scheduledTime})`);
  await ringDeviceForTask(taskName, scheduledTime);
  res.json({ ok: true, taskName, scheduledTime, deviceState });
});

app.use("/api", router);

export default app;
