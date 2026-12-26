import { Router } from "express";
import { signUpUser, logInUser, logOutUser, refreshUser } from "../controllers/auth.controller.js";

const safe = (controller) => (req, res, next) => controller(req, res).catch(next);

const router = Router();

router.route("/signup").post(safe(signUpUser));
router.route("/login").post(safe(logInUser));
router.route("/logout").post(safe(logOutUser));
router.route("/refresh").post(safe(refreshUser));

export default router;