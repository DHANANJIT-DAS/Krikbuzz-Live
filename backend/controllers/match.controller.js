import Ball from "../models/ball.model.js";
import { toMessage } from "../models/ball.model.js";
import MatchState from "../models/match.model.js";
import { scorecardOf } from "../ball-simulator/simulator/scorecard.js";

const RECENT_BALLS = 60;


const serverError = (res, error, message) => {
    console.error(message, error);
    if (res.headersSent) return;
    return res.status(500).json({
        success: false,
        message,
    });
}


const loadScorecard = async (matchId) => {
    const saved = await MatchState.findOne({matchId}).select("-state.pool").lean();
    return saved ? scorecardOf(saved.state) : null;
}


const listMatches = async (req, res) => {
    try {
        const saved = await MatchState.find().sort({ updatedAt: -1 }).limit(50).select("-state.pool").lean();
        return res.status(200).json({
            success: true,
            matches: saved.map(({ state }) => scorecardOf(state)),
        });
    } catch (error) {
        return serverError(res, error, "Could not load matches.");
    }
}


const getMatch = async (req, res) => {
    try {
        const match = await loadScorecard(req.params.id);
        if (!match) return res.status(404).json({
            success: false,
            message: "Match not found",
        });

        const latest = await Ball.find({
            matchId: match.id,
            cycle: match.cycle
        }).sort({ seq: -1 }).limit(RECENT_BALLS).lean();

        return res.status(200).json({
            success: true,
            matchScore: match,
            balls: latest.reverse().map(toMessage),
        });
    } catch (error) {
        return serverError(res, error, "Could not load the match.");
    }
}


const getBalls = async (req, res) => {
    try {
        const since = Number(req.query.since ?? 0);
        if (!Number.isInteger(since) || since < 0) {
            return res.status(400).json({
                success: false,
                message: "since must be a whole number, 0 or more",
            });
        }
        if (!(await MatchState.exists({ matchId: req.params.id }))) {
            return res.status(404).json({
                success: false,
                message: "Match not found",
            });
        }
        return res.status(200).json({
            success: true,
            balls: await Ball.since(req.params.id, since),
        });
    } catch (error) {
        return serverError(res, error, "Could not load balls.");
    }
}


const simulateMatch = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            message: "Admin verified .",
        });
    } catch (error) {
        return serverError(res, error, "Could not start the simulation.");
    }
}


export {loadScorecard, listMatches, getMatch, getBalls, simulateMatch};
