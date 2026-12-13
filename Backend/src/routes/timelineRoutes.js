import { Router } from "express";
import {
  getTimelineTree,
  timeTravelRewind,
  getNodeDiff,
} from "../controllers/timeLineController.js";

const router = Router();

router.get("/:sessionId/tree", getTimelineTree);
router.post("/:sessionId/rewind/:nodeId", timeTravelRewind);
router.get("/:sessionId/diff", getNodeDiff);

export default router;