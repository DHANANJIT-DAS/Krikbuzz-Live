import mongoose from "mongoose";


const Integer = (min, max) => ({
    type: Number,
    required: true,
    min,
    max,
    validate: {
        validator: Number.isInteger,
        message: "{PATH} must be a whole number",
    }
});

const BallSchema = new mongoose.Schema({

    matchId: {
        type: String,
        required: true,
    },

    seq: Integer(1),
    cycle: Integer(1),
    innings: Integer(1, 2),
    over: Integer(1, 20),
    ball: Integer(1, 6),

    battingTeam: {
        type: String,
        required: true,
    },
    bowlingTeam: {
        type: String,
        required: true,
    },

    striker: {
        type: {
            id: {type: String, required: true},
            name: {type: String, required: true},
        },
        required: true,
    },
    nonStriker: {
        type: {
            id: {type: String, required: true},
            name: {type: String, required: true},
        },
        required: true,
    },
    bowler: {
        type: {
            id: {type: String, required: true},
            name: {type: String, required: true},
        },
        required: true,
    },

    delivery: {
        type: String,
        enum: ["legal", "wide", "noBall"],
        required: true,
    },
    freeHit: {
        type: Boolean,
        required: true,
    },
    boundary: {
        type: Boolean,
        required: true,
    },

    runs: {
        bat: Integer(0, 10),
        extras: Integer(0, 20),
        total: Integer(0, 20),
    },
    extras: {
        wides: Integer(0, 20),
        noBalls: Integer(0, 5),
        byes: Integer(0, 20),
        legByes: Integer(0, 20),
    },

    wicket: {
        type: {
            kind: {type: String, required: true},
            player: {
                type: {
                    id: {type: String, required: true},
                    name: {type: String, required: true},
                },
                required: true,
            },
            fielder: {type: String, default: null},
            byBowler: {type: Boolean, required: true},
            howOut: {type: String, required: true}

        },
        default: null,
    },

    label: {
        type: String,
        required: true,
    },
    text: {
        type: String,
        required: true,
    },

    score: {
        runs: Integer(0),
        wickets: Integer(0, 10),
        legalBalls: Integer(0, 120),
        overs: {
            type: String,
            required: true,
        },
        runRate: {
            type: Number,
            required: true,
        },
        target: {
            type: Number,
            default: null,
        },
        runsNeeded: {
            type: Number,
            default: null,
        },
        ballsLeft: {
            type: Number,
            default: null,
        },
        requiredRunRate: {
            type: Number,
            default: null,
        }
    },

    overSummary: {
        type: mongoose.Schema.Types.Mixed, 
        default: null,
    },
    inningsEnd: {
        type: mongoose.Schema.Types.Mixed, 
        default: null,
    },
    matchEnd: {
        type: mongoose.Schema.Types.Mixed, 
        default: null,
    },

    commentary: {
        type: {
            text: {type: String, required: true},
            model: {type: String, default: null},
            at: {type: Date, required: true}
        },
        default: null,
    },

    outcome: {
        type: mongoose.Schema.Types.Mixed, 
        select: false,
    },

    at: {
        type: Date,
        required: true,
    }


}, {minimize: false, timestamps: true});




BallSchema.index({ matchId: 1, seq: 1 }, { unique: true });
BallSchema.index({ matchId: 1, cycle: 1, seq: 1 });
BallSchema.index({ at: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { matchId: "demo" } });


export function toMessage (doc) {
    const { _id, __v, outcome, at, commentary, ...ball } = doc;
    return {
        type: "ball",
        ...ball,
        commentary: commentary ? { text: commentary.text, at: toIso(commentary.at) } : null,
        at: toIso(at),
    };
}

const toIso = (value) => (value instanceof Date ? value.toISOString() : value);

BallSchema.statics.record = async function record (ball, outcome) {
    try {
        await new this({ ...ball, outcome }).save();
        return true;
    } catch (error) {
        if (error?.code === 11000 && error.keyPattern?.matchId && error.keyPattern?.seq) return false;
        throw error;
    }
};


BallSchema.statics.since = async function since (matchId, seq = 0, newest = 0) {
    if (typeof matchId !== "string") return [];
    const after = Number.isInteger(seq) && seq > 0 ? seq : 0;
    const query = this.find({ matchId, seq: { $gt: after } });
    const balls = newest > 0
        ? (await query.sort({ seq: -1 }).limit(newest).lean()).reverse()
        : await query.sort({ seq: 1 }).lean();
    return balls.map(toMessage);
};


BallSchema.statics.attachCommentary = async function attachCommentary (matchId, seq, { text, model = null }) {
    if (typeof matchId !== "string") return false;
    const clean = typeof text === "string" ? text.replace(/\s+/g, " ").trim(): "";
    if (!clean) return false;
    const result = await this.updateOne(
        { matchId, seq, commentary: null },
        { $set: { commentary: { text: clean, model, at: new Date() } } },
    );
    return result.modifiedCount === 1;
};



const Ball = mongoose.model("Ball", BallSchema);
export default Ball;