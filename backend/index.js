import "dotenv/config";
import connectDB from "./db/index.js";
import httpServer from "./app.js";
import { startDemo, resumeMatches } from "./ball-simulator/runSimulator.js";
import { startPredictionService } from "./services/prediction.service.js";
import { startCommentaryService } from "./services/commentary.service.js";


connectDB()
.then(async () => {
    await startPredictionService();
    startCommentaryService();
    await startDemo();
    resumeMatches().catch((error) => console.error("Unfinished matches were not resumed:", error));
    httpServer.listen(process.env.PORT, () => {
        console.log(`Server is listening at port: ${process.env.PORT}`);
    });
})
.catch((error) => {
    console.error("Server initialization error", error);
    process.exit(1);
});



