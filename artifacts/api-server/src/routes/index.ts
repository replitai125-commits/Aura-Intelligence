import { Router, type IRouter } from "express";
import healthRouter from "./health";
import councilRouter from "./council";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(councilRouter);
router.use(openaiRouter);

export default router;
