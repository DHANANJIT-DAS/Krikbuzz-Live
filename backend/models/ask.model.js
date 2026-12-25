import mongoose from "mongoose";


const MAX_LENGTH = 200;
const HISTORY_SIZE = 30;

const QuestionSchema = new mongoose.Schema({

    matchId: { 
        type: String, 
        required: true,
    },
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User", 
        required: true 
    },

    question: {
        type: String,
        required: [true, "Please write a question."],
        trim: true,
        maxlength: [MAX_LENGTH, `A question can have at most ${MAX_LENGTH} letters.`],
    },

    answer: { 
        type: String, 
        required: true 
    },

    teams: { 
        type: String, 
        required: true 
    },

    innings: { 
        type: Number, 
        required: true 
    },

    overs: { 
        type: String, 
        required: true 
    },

}, { timestamps: true });


QuestionSchema.index({ matchId: 1, userId: 1, createdAt: -1 });

QuestionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { matchId: "demo" } });

export function toQuestion({ _id, question, answer, teams, innings, overs, createdAt }) {
    return { 
        id: String(_id), 
        question, 
        answer, 
        teams, 
        innings, 
        overs, 
        at: createdAt 
    };
}

QuestionSchema.statics.history = async function history (matchId, userId) {
    const questions = await this.find({ matchId, userId }).sort({ createdAt: -1 }).limit(HISTORY_SIZE).lean();
    return questions.reverse().map(toQuestion);
};

const Question = mongoose.model("Question", QuestionSchema);
export default Question;
