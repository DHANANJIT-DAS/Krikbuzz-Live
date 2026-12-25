import Ball from "../models/ball.model.js";
import MatchState from "../models/match.model.js";
import Question, {toQuestion} from "../models/ask.model.js";
import { answerQuestion } from "../ask-ai/ask.js";
import { currentLeaderboard, lastRounds } from "../services/prediction.service.js";

const LAST_BALLS = 8;


export const getMyQuestions = async (req, res) => {

    const matchId = req.params.id;
    const user = req.user;

    try {

        const questions = await Question.history(matchId, user._id);
        return res.status(200).json({ 
            success: true,
            questions 
        });

    } catch (error) {

        console.error("[Ask] fetching error:", error);
        return res.status(500).json({ 
            success: false,
            message: "Something went wrong. Please try again.",
        });

    }
};

export const postAsk = async (req, res) => {

    const matchId = req.params.id;
    const user = req.user;
    const question = req.body?.question;

    try {
        
        const asked = new Question({ 
            matchId, 
            userId: user._id, 
            question,
        });

        await asked.validate(["matchId", "userId", "question"]);

        const [saved, lastBalls] = await Promise.all([
            MatchState.findOne({ matchId }).select("-state.pool").lean(),
            Ball.find({ matchId }).sort({ seq: -1 }).limit(LAST_BALLS).select("seq cycle over ball text").lean(),
        ]);

        if (!saved) {
            return res.status(404).json({ 
                success: false,
                message: "Match not found",
            });
        }

        const { cycle } = saved.state;
        const [rows, rounds] = await Promise.all([
            currentLeaderboard(matchId, cycle), 
            lastRounds(matchId, cycle)
        ]);

        const answer = await answerQuestion(asked.question, saved.state, lastBalls, { rows, rounds, userId: user._id });
        if (!answer) return res.status(503).json({ 
            success: false,
            message: "The AI is busy. Please try again in a minute.",
        });

        asked.set({ answer, ...momentOf(saved.state) });
        await asked.save();
        const answered = toQuestion(asked);

        return res.status(200).json({
            success: true,
            answered,
        });

    } catch (error) {

        if (error.name === "ValidationError") {
            return res.status(400).json({ 
                success: false,
                message: Object.values(error.errors)[0].message,
            });
        }

        console.error("[Ask] posting error:", error);
        return res.status(500).json({ 
            success: false,
            message: "Something went wrong. Please try again.", 
        });

    }
};


function momentOf({ teams, innings }) {
    const balls = innings?.at(-1)?.legalBalls ?? 0;
    return {
        teams: teams.map((team) => team.id).join(" vs "),
        innings: innings?.length ?? 0,
        overs: `${Math.floor(balls / 6)}.${balls % 6}`,
    };
}
