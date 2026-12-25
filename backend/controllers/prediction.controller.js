import Prediction from "../models/prediction.model.js";
import { currentMatch } from "../services/prediction.service.js";


const toPick = ({ cycle, innings, over, bucket, points, runs }) => ({ cycle, innings, over, bucket, points, runs });
const position = ({ innings, over }) => innings * 100 + over;


const postPrediction = async (req, res) => {

    const matchId = req.params.id;
    const user = req.user;

    const { innings, over, bucket } = req.body ?? {};

    try {

        const match = await currentMatch(matchId);
        if (!match) return res.status(404).json({ 
            success: false,
            message: "Match not found" 
        });

        
        const prediction = new Prediction({
            matchId: match.id,
            cycle: match.cycle,
            innings,
            over,
            bucket,
            userId: user._id,
            name: user.name,
        });

        await prediction.validate();


        const { openOver } = match;
        if (openOver.cycle === match.cycle) {

            if (position(prediction) < position(openOver)) {
                return res.status(409).json({ 
                    success: false,
                    message: `Over ${over} has already started`, 
                });
            }

        } else {
            
            if (match.id !== "demo") return res.status(409).json({ 
                success:false,
                message: "There are no more overs to predict in this match",
            });
            if (position(prediction) !== position(openOver)) return res.status(409).json({
                success: false,
                message: "That over has already started",
            });

            prediction.cycle = openOver.cycle;
        }

        await prediction.save();
        return res.status(201).json({ 
            success: true,
            prediction: toPick(prediction),
        });

    } catch (error) {

        if (error.code === 11000) {

            return res.status(409).json({ 
                success: false,
                message: `You have already predicted over ${req.body.over}` 
            });
        }

        else if (error.name === "ValidationError") {

            return res.status(400).json({ 
                success: false,
                message: "Send innings (1 or 2), over (1 to 20) and bucket (0-5, 6-10 or 11+)" 
            });

        } else {

            console.error("[Predictions] posting error ", error);
            return res.status(500).json({ 
                success: false,
                message: "Something went wrong. Please try again." 
            });

        }
  
    }
};


const getMyPredictions = async (req, res) => {

    const matchId = req.params.id;
    const user = req.user;

    try {

        const match = await currentMatch(matchId);
        if (!match) return res.status(404).json({ 
            success: false,
            message: "Match not found" 
        });

        const mine = await Prediction.find({
            matchId: match.id,
            cycle: { $in: [match.cycle, match.openOver.cycle] },
            userId: user._id,
        }).sort({ cycle: 1, innings: 1, over: 1 }).lean();

        return res.status(200).json({ 
            success: true,
            predictions: mine.map(toPick) 
        });

    } catch (error) {

        console.error("[Predictions] fetching error ", error);
        return res.status(500).json({ 
            success: false,
            message: "Something went wrong. Please try again." 
        });

    }
};


const getLeaderboard = async (req, res) => {

    const matchId = req.params.id;

    try {

        const match = await currentMatch(matchId);
        if (!match) return res.status(404).json({ 
            success: false,
            message: "Match not found",
        });

        const rows = await Prediction.leaderboard(match.id, match.cycle);

        return res.status(200).json({ 
            success: true,
            cycle: match.cycle, 
            rows,  
        });

    } catch (error) {

        console.error("[Predictions] leaderboard fetching error ", error);
        return res.status(500).json({ 
            success: false,
            message: "Something went wrong. Please try again." 
        });

    }
};

export { postPrediction, getMyPredictions, getLeaderboard };
