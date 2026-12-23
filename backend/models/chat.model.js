import mongoose from "mongoose";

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
        required: true,
    },

}, {timestamps: true});

MessageSchema.index({ matchId: 1, createdAt: -1, _id: -1 });

const Message = mongoose.model("Message", MessageSchema);
export default Message;