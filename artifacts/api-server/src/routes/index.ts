import { Router, type IRouter } from "express";
import healthRouter from "./health";
import councilRouter from "./council";
import stripeRouter from "./stripe";
import stripeSeedRouter from "./stripe-seed";

const router: IRouter = Router();

router.use(healthRouter);
router.use(councilRouter);
router.use(stripeRouter);
router.use(stripeSeedRouter);

export default router;
