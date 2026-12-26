import "dotenv/config";
import express from "express";
import { createServer } from "http";
import cors from "cors";
import cookieParser from "cookie-parser";

import { startMatchSocket } from "./socket/match.socket.js";

import verifyAuth from "./middlewares/verifyAuth.middleware.js";

import authRoutes from "./routes/auth.routes.js";
import MatchRoutes from "./routes/match.routes.js";

const app = express();
const httpServer = createServer(app);
startMatchSocket(httpServer);

app.use(
    cors({
        origin: process.env.CLIENT_ORIGIN,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);
app.use(express.json());
app.use(express.urlencoded({
    extended: true,
}));
app.use(cookieParser());


app.get("/api/health", (req, res) => {
    return res.status(200).json({
        status: "ok"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/matches", verifyAuth, MatchRoutes);

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status ?? 500;
    if (status >= 500) console.error("[App] Unhandled error:", error);
    return res.status(status).json({
        success: false,
        message: status >= 500 ? "Something went wrong. Please try again." : "The request is not valid.",
    });
});



export default httpServer;