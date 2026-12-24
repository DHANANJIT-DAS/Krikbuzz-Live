import Ball from "../models/ball.model.js";
import Prediction, { pointsFor } from "../models/prediction.model.js";
import { loadScorecard } from "../controllers/match.controller.js";
import { scorecardOf } from "../ball-simulator/simulator/scorecard.js";
import { eventHandler } from "../socket/match.socket.js";


const current = new Map();

export const currentMatch = async (matchId) => current.get(matchId) ?? loadScorecard(matchId);

export async function startPredictionService() {
    await scoreMissedOvers();

    eventHandler.on("ball", async (matchId, ball, state) => {
        current.set(matchId, scorecardOf(state));
        if (ball.overSummary) await finishOver(matchId, ball.overSummary);
    });
}

async function finishOver(matchId, result) {
    const { cycle, innings, over, runs, bucket } = result;
    try {
        await Prediction.scoreOver(matchId, result);
        eventHandler.emit("leaderboard", matchId, {
            type: "leaderboard",
            cycle, innings, over, runs, bucket,
            points: pointsFor(bucket), // so every fan's page can show what his own prediction won
            rows: await Prediction.leaderboard(matchId, cycle),
        });
    } catch (error) {
        console.error(`Over ${over} of "${matchId}" was not scored:`, error.message);
    }
}


async function scoreMissedOvers() {
    const open = await Prediction.aggregate([
        { $match: { points: null } },
        { $group: { _id: { matchId: "$matchId", cycle: "$cycle", innings: "$innings", over: "$over" } } },
    ]);
    for (const { _id: { matchId, cycle, innings, over } } of open) {
        const last = await Ball.findOne({ matchId, cycle, innings, over, overSummary: { $ne: null } }).lean();
        if (last) await Prediction.scoreOver(matchId, last.overSummary);
    }
}
