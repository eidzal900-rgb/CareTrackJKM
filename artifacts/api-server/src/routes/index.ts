import { Router, type IRouter } from "express";
import healthRouter from "./health";
import workersRouter from "./workers";
import clientsRouter from "./clients";
import schedulesRouter from "./schedules";
import careLogsRouter from "./careLogs";
import dashboardRouter from "./dashboard";
import customTasksRouter from "./customTasks";
import reportsRouter from "./reports";
import announcementsRouter from "./announcements";
import deviceRouter from "./device";
import alertsRouter from "./alerts";
import authRouter from "./auth";
import aggregateReportRouter from "./aggregateReport";
import clerkBridgeRouter from "./clerkBridge";
import institutionsRouter from "./institutions";
import pushRouter from "./push";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(workersRouter);
router.use(clientsRouter);
router.use(schedulesRouter);
router.use(careLogsRouter);
router.use(dashboardRouter);
router.use(customTasksRouter);
router.use(reportsRouter);
router.use(announcementsRouter);
router.use(deviceRouter);
router.use(alertsRouter);
router.use(aggregateReportRouter);
router.use(clerkBridgeRouter);
router.use(institutionsRouter);
router.use(pushRouter);

export default router;
