import dotenv from "dotenv";
dotenv.config();
import connectDB from "./db/index.js";
import httpServer from "./app.js";
import { startDemo, resumeMatches } from "./ball-simulator/runSimulator.js";


connectDB()
.then(() => {
    startDemo();
    resumeMatches();
    httpServer.listen(process.env.PORT, () => {
        console.log(`Server is listening at port: ${process.env.PORT}`);
    });
})
.catch((error) => {
    console.log("Server initialization error", error);
});



