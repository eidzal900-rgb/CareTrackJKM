import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";
import router from "./routes";
import { logger } from "./lib/logger";
import { db, workersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  getDeviceState,
  setDeviceState,
  ringBuzzer,
  ackBuzzer,
  resetBuzzer,
} from "./lib/deviceState";
import { addAlert } from "./lib/alerts";
import { startScheduler } from "./lib/scheduler";

const app: Express = express();

app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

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

app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

app.get("/api/device", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/device/control", (_req, res) => {
  res.json(getDeviceState());
});

app.post("/api/device/control", (req, res) => {
  const buzzer = !!req.body?.buzzer;
  const ack = !!req.body?.ack;
  res.json(setDeviceState({ buzzer, ack }));
});

app.post("/api/device/control/ring", (_req, res) => {
  res.json(ringBuzzer());
});

app.post("/api/device/control/ack", (_req, res) => {
  res.json(ackBuzzer());
});

app.post("/api/device/control/reset", (_req, res) => {
  res.json(resetBuzzer());
});

app.post("/api/tasks/trigger", async (req, res) => {
  const taskName = String(req.body?.taskName ?? "");
  const scheduledTime = String(req.body?.scheduledTime ?? "");
  if (!taskName || !scheduledTime) {
    res.status(400).json({ error: "taskName and scheduledTime required" });
    return;
  }
  await notifyCurrentShiftWorkers(`Tugasan bermula: ${taskName} (${scheduledTime})`);
  addAlert({
    taskName,
    scheduledTime,
    activityType: "manual",
    clientId: null,
    clientName: null,
    assignedWorkerId: null,
  });
  const state = ringBuzzer();
  res.json({ ok: true, taskName, scheduledTime, deviceState: state });
});

app.use("/api", router);

startScheduler(15_000);

export default app;
