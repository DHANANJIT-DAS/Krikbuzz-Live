import mongoose from "mongoose";


export const BUCKETS = ["0-5", "6-10", "11+"];
const POINTS = [10, 3, 0];

const PredictionSchema = new mongoose.Schema({

    matchId: { 
        type: String, 
        required: true, 
    },
    cycle: { 
        type: Number, 
        required: true 
    },
    innings: { 
        type: Number, 
        required: true, 
        enum: [1, 2] 
    },
    over: { 
        type: Number, 
        required: true, 
        min: 1, 
        max: 20, 
        validate: Number.isInteger, 
    },
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User", 
        required: true 
    },
    name: { 
        type: String, 
        required: true,
    },
    bucket: { 
        type: String, 
        required: true, 
        enum: BUCKETS,
    },
    points: { 
        type: Number, 
        default: null 
    }, // 10, 3 or 0 after the over
    runs: { 
        type: Number, 
        default: null 
    },   // the runs of the over, after the over

}, { timestamps: true });


PredictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }, { unique: true });

PredictionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { matchId: "demo" } });

export function pointsFor(result) {
    const right = BUCKETS.indexOf(result);
    return Object.fromEntries(BUCKETS.map((bucket, i) => [bucket, POINTS[Math.abs(i - right)]]));
}

PredictionSchema.statics.scoreOver = async function scoreOver(matchId, { cycle, innings, over, runs, bucket }) {
    const points = pointsFor(bucket);
    await this.bulkWrite(BUCKETS.map((picked) => ({
        updateMany: {
            filter: { matchId, cycle, innings, over, bucket: picked },
            update: { $set: { points: points[picked], runs } },
        },
    })));
};

PredictionSchema.statics.leaderboard = async function leaderboard(matchId, cycle, limit = 50) {
    const fans = await this.aggregate([
        { $match: { matchId, cycle, points: { $ne: null } } },
        { $sort: { innings: 1, over: 1 } }, 
        { $group: {
            _id: "$userId",
            name: { $last: "$name" },
            points: { $sum: "$points" },
            picks: { $sum: 1 },
            right: { $sum: { $cond: [{ $eq: ["$points", POINTS[0]] }, 1, 0] } },
            last: { $last: { innings: "$innings", over: "$over", bucket: "$bucket", points: "$points" } },
        } },
        { $sort: { points: -1, right: -1, name: 1, _id: 1 } },
        { $limit: limit },
    ]);

    let rank = 0;
    return fans.map(({ _id, ...fan }, i) => {
        if (i === 0 || fan.points !== fans[i - 1].points) rank = i + 1;
        return { rank, userId: String(_id), ...fan };
    });
};

const Prediction = mongoose.model("Prediction", PredictionSchema);
export default Prediction;
