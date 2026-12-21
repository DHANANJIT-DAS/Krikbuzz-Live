import express from "express";
import { createServer } from "http";


const app = express();
const httpServer = createServer(app);



app.get("/api/health", (req, res) => {
    return res.json({
        "status": "ok",
    })
});


export default httpServer;