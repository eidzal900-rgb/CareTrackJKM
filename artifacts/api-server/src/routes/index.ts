import { Router, type IRouter } from "express";
import healthRouter from "./health";
import workersRouter from "./workers";
import clientsRouter from "./clients";
import schedulesRouter from "./schedules";
import careLogsRouter from "./careLogs";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(workersRouter);
router.use(clientsRouter);
router.use(schedulesRouter);
router.use(careLogsRouter);
router.use(dashboardRouter);

export default router;
