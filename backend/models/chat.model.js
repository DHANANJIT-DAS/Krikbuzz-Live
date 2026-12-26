import mongoose from "mongoose";

const MAX_LENGTH = 300;

const MessageSchema = new mongoose.Schema({
    matchId: { 
        type: String, 
        required: true,
    },
    userId: { 
        type: mongoose.Schema.Types.ObjectId, ref: 'User', 
        required: true,
    },
    name: { 
        type: String, 
        required: true,
    },
    text: {
        type: String,
        required: [true, "Please write a message."],
        trim: true,
        maxlength: [MAX_LENGTH, `A message can have at most ${MAX_LENGTH} letters.`],
    },
    removed: {
        type: Boolean,
        default: false,
    },

}, {timestamps: true, toJSON: { transform: (doc, ret) => toChatMessage(ret) }});

MessageSchema.index({ matchId: 1, createdAt: -1, _id: -1 });


function toChatMessage({ _id, matchId, userId, name, text, removed, createdAt }) {
    return {
        type: "chat",
        _id: String(_id),
        matchId,
        userId: String(userId),
        name,
        text: removed ? "" : text,
        removed: Boolean(removed),
        at: createdAt
    };
}

MessageSchema.statics.recent = async function recent(matchId, limit = 50) {
    if (typeof matchId !== "string") return [];
    const messages = await this.find({ matchId }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
    return messages.reverse().map(toChatMessage);
};

const Message = mongoose.model("Message", MessageSchema);
export default Message;