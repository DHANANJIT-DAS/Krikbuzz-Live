import dotenv from "dotenv";
dotenv.config();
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

app.use(express.json());
app.use(express.urlencoded({
    extended: true,
}));
app.use(cookieParser());
app.use(
    cors({
        origin: process.env.CLIENT_ORIGIN,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);


app.get("/api/health", (req, res) => {
    return res.status(200).json({
        status: "ok"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/matches", verifyAuth, MatchRoutes);



export default httpServer;