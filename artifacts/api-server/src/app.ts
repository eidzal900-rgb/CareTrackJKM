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
  getDeviceSettings,
  updateDeviceSettings,
  markDeviceSeen,
  DeviceSettingsValidationError,
} from "./lib/deviceState";
import { addAlert } from "./lib/alerts";
import { startScheduler } from "./lib/scheduler";
import { sendPushToAudience } from "./lib/expoPush";
import { requireAdmin } from "./lib/adminAuth";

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

app.post("/api/device/control", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  const buzzer = !!req.body?.buzzer;
  const ack = !!req.body?.ack;
  res.json(setDeviceState({ buzzer, ack }));
});

app.post("/api/device/control/ring", (_req, res) => {
  const state = ringBuzzer();
  void sendPushToAudience("admins", {
    title: "Loceng penjaga ditekan",
    body: "Penghuni memerlukan bantuan. Sila semak segera.",
    data: { kind: "ring", at: state.updatedAt },
  });
  res.json(state);
});

app.post("/api/device/control/ack", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  res.json(ackBuzzer());
});

// Device-initiated silence (button press on ESP8266 while buzzer is sounding).
// No admin auth — equivalent in trust to /control/ring which the same device calls.
app.post("/api/device/control/silence", (_req, res) => {
  res.json(ackBuzzer());
});

app.post("/api/device/control/reset", async (req, res) => {
  if (!(await requireAdmin(req, res))) return;
  res.json(resetBuzzer());
});

// --- Settings: read is public (firmware fetches), write is admin-only ---
app.get("/api/device/settings", async (_req, res) => {
  const settings = await getDeviceSettings();
  res.json(settings);
});

app.put("/api/device/settings", async (req, res) => {
  const role = String(req.header("x-admin-username") ?? "").trim();
  if (!role) {
    res.status(403).json({ error: "Hanya pentadbir boleh ubah tetapan peranti" });
    return;
  }
  try {
    const updated = await updateDeviceSettings(req.body ?? {});
    res.json(updated);
  } catch (err) {
    if (err instanceof DeviceSettingsValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }
});

// --- Combined sync endpoint for firmware: returns both control + settings,
// and updates last-seen timestamp so admin UI can show device online status. ---
app.get("/api/device/sync", async (_req, res) => {
  await markDeviceSeen();
  const settings = await getDeviceSettings();
  res.json({
    control: getDeviceState(),
    settings: {
      deviceName: settings.deviceName,
      enabled: settings.enabled,
      buzzerPin: settings.buzzerPin,
      buttonPin: settings.buttonPin,
      buzzerFrequencyHz: settings.buzzerFrequencyHz,
      beepOnMs: settings.beepOnMs,
      beepOffMs: settings.beepOffMs,
      pollIntervalMs: settings.pollIntervalMs,
      alertPattern: settings.alertPattern,
    },
  });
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
