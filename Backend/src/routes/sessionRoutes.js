import { Router } from "express";
import {
  createSession,
  getSession,
  startAgentRun,
  runCustomSandboxCode,
} from "../controllers/sessionController.js";

const router = Router();

router.post("/", createSession);
router.get("/:sessionId", getSession);
router.post("/:sessionId/run", startAgentRun);
router.post("/:sessionId/run-code", runCustomSandboxCode);

export default router;