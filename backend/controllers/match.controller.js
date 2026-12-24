import Ball from "../models/ball.model.js";
import { toMessage } from "../models/ball.model.js";
import MatchState from "../models/match.model.js";
import { scorecardOf } from "../ball-simulator/simulator/scorecard.js";

const RECENT_BALLS = 60;


const loadScorecard = async (matchId) => {
    const saved = await MatchState.findOne({matchId}).select("-state.pool").lean();
    return saved ? scorecardOf(saved.state) : null;
}


const listMatches = async (req, res) => {
    const saved = await MatchState.find().sort({ updatedAt: -1 }).limit(50).select("-state.pool").lean();
    return res.json({ 
        matches: saved.map(({ state }) => scorecardOf(state)) 
    });
}


const getMatch = async (req, res) => {

    const match = await loadScorecard(req.params.id);
    if (!match) return res.status(404).json({ 
        success: false,
        message: "Match not found",
    });

    const latest = await Ball.find({ 
        matchId: match.id, 
        cycle: match.cycle 
    }).sort({ seq: -1 }).limit(RECENT_BALLS).lean();

    res.status(200).json({
        success: true,
        matchScore: match, 
        balls: latest.reverse().map(toMessage),
    });
}


const getBalls = async (req, res) => {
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
    res.status(200).json({ 
        success: true,
        balls: await Ball.since(req.params.id, since),
    });

}


export {loadScorecard, listMatches, getMatch, getBalls};
