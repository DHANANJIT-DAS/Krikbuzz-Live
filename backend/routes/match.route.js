import Router from "express";
import { getBalls, getMatch, listMatches } from "../controllers/match.controller.js";


const safe = (controller) => (req, res, next) => controller(req, res).catch(next);

const router = Router();

router.route("/").get(safe(listMatches));
router.route("/:id").get(safe(getMatch));
router.route("/:id/balls").get(safe(getBalls));

export default router;
