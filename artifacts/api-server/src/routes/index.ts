import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import reportsRouter from "./reports.js";
import pharmaciesRouter from "./pharmacies.js";
import remindersRouter from "./reminders.js";
import adminRouter from "./admin.js";
import doctorsRouter from "./doctors.js";
import doctorRouter from "./doctor.js";
import pharmacyRouter from "./pharmacy.js";
import consultationsRouter from "./consultations.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/reports", reportsRouter);
router.use("/pharmacies", pharmaciesRouter);
router.use("/reminders", remindersRouter);
router.use("/admin", adminRouter);
router.use("/doctors", doctorsRouter);
router.use("/doctor", doctorRouter);
router.use("/pharmacy", pharmacyRouter);
router.use("/consultations", consultationsRouter);

export default router;
