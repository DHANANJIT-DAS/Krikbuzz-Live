import Router from "express";
import { signUpUser, logInUser, logOutUser, refreshUser } from "../controllers/auth.controller.js";

const router = Router();

router.route("/signup").post(signUpUser);
router.route("/login").post(logInUser);
router.route("/logout").post(logOutUser);
router.route("/refresh").post(refreshUser);

export default router;