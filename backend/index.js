import dotenv from "dotenv";
dotenv.config();
import connectDB from "./db/index.js";
import httpServer from "./app.js";
import { startDemo, resumeMatches } from "./ball-simulator/runSimulator.js";
import { startPredictionService } from "./services/prediction.service.js";
// import { startCommentaryService } from "./services/commentary.service.js";


connectDB()
.then(() => {
    startDemo();
    resumeMatches();
    startPredictionService();
    // startCommentaryService();
    httpServer.listen(process.env.PORT, () => {
        console.log(`Server is listening at port: ${process.env.PORT}`);
    });
})
.catch((error) => {
    console.log("Server initialization error", error);
});



