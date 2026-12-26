import { Router } from "express";
import { getBalls, getMatch, listMatches, simulateMatch } from "../controllers/match.controller.js";
import verifyAdmin from "../middlewares/verifyAdmin.middleware.js";
import { getChat, postChat } from "../controllers/chat.controller.js";
import { getLeaderboard, getMyPredictions, postPrediction } from "../controllers/prediction.controller.js";
import { getMyQuestions, postAsk } from "../controllers/ask.controller.js";
import { chatLimit } from "../middlewares/chatLimit.middleware.js";
import { askLimit } from "../middlewares/askLimit.middleware.js";



const safe = (controller) => (req, res, next) => controller(req, res).catch(next);

const router = Router();

router.route("/").get(safe(listMatches));
router.route("/:id").get(safe(getMatch));
router.route("/:id/balls").get(safe(getBalls));
router.route("/:id/simulate").post(verifyAdmin, safe(simulateMatch));

router.route("/:id/chat").get(safe(getChat));
router.route("/:id/chat").post(chatLimit, safe(postChat));

router.route("/:id/leaderboard").get(safe(getLeaderboard));
router.route("/:id/predictions").get(safe(getMyPredictions));
router.route("/:id/predictions").post(safe(postPrediction));


router.route("/:id/ask").get(safe(getMyQuestions));
router.route("/:id/ask").post(askLimit, postAsk);


export default router;
