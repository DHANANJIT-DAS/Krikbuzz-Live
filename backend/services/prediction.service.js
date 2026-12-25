import Ball from "../models/ball.model.js";
import Prediction, { pointsFor } from "../models/prediction.model.js";
import { loadScorecard } from "../controllers/match.controller.js";
import { scorecardOf } from "../ball-simulator/simulator/scorecard.js";
import { eventHandler } from "../socket/match.socket.js";


const current = new Map(); // matchId -> Scorecard(latest)

export const currentMatch = async (matchId) => current.get(matchId) ?? loadScorecard(matchId);

const leaderboards = new Map(); // matchId -> { cycle, rows }

export async function currentLeaderboard(matchId, cycle) {
    const saved = leaderboards.get(matchId);
    return saved?.cycle === cycle ? saved.rows : Prediction.leaderboard(matchId, cycle);
}

const pastRounds = new Map(); // matchId -> [{ cycle, teams, top }]
const PAST_ROUNDS = 3;

export async function lastRounds(matchId, cycle) {
    const known = pastRounds.get(matchId) ?? [];
    const rounds = [];
    for (let past = cycle - 1; past >= Math.max(1, cycle - PAST_ROUNDS); past -= 1) {
        rounds.push(known.find((round) => round.cycle === past) ?? await loadRound(matchId, past));
    }
    if (rounds.length) pastRounds.set(matchId, rounds); // this also removes the older ones
    return rounds;
}

async function loadRound(matchId, cycle) {
    const [rows, ball] = await Promise.all([
        Prediction.leaderboard(matchId, cycle),
        Ball.findOne({ matchId, cycle }).select("battingTeam bowlingTeam").lean(), // any ball knows the two teams
    ]);
    return {
        cycle,
        teams: ball && `${ball.battingTeam} vs ${ball.bowlingTeam}`,
        top: rows.filter((row) => row.rank === 1), // more than one fan if they have the same points
    };
}

export async function startPredictionService() {
    await scoreMissedOvers();

    eventHandler.on("ball", async (matchId, ball, state) => {
        current.set(matchId, scorecardOf(state));
        if (ball.overSummary) await finishOver(matchId, ball.overSummary);

        if (ball.matchEnd) {
            leaderboards.delete(matchId);
            if (matchId !== "demo") current.delete(matchId);
        }
    });
}

async function finishOver(matchId, result) {
    const { cycle, innings, over, runs, bucket } = result;
    try {
        await Prediction.scoreOver(matchId, result);
        const rows = await Prediction.leaderboard(matchId, cycle);
        leaderboards.set(matchId, { cycle, rows });
        eventHandler.emit("leaderboard", matchId, {
            type: "leaderboard",
            cycle, innings, over, runs, bucket,
            points: pointsFor(bucket),
            rows,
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
