import ChatMessage from "../models/chat.model.js";
import MatchState from "../models/match.model.js";
import { eventHandler } from "../socket/match.socket.js";
import { isAbusive } from "../ai-moderation/moderation.js";


const MAX_WAIT_MS = Number(process.env.CHAT_AI_WAIT_MS) || 2000;


const getChat = async (req, res) => {
    const matchId = req.params.id;
    try {

        const messages = await ChatMessage.recent(matchId);
        if (!messages) {{
            return res.status(404).json({
                success: false,
                message: "Match not found",
            })
        }}

        return res.status(200).json({
            success: true,
            messages,
        })
        
    } catch (error) {
        console.log("[Chat] fetching error", error);
        return res.status(500).json({
            success: false,
            message: "Server error. Please try again .",
        })
    }
    
}

const postChat = async (req, res) => {

    const matchId = req.params.id;
    const userId = req.user._id;
    const name = req.user.name;
    const text = req.body?.text;


    try {
        const message = new ChatMessage({
            matchId,
            userId,
            name,
            text,
        });

        await message.validate();

        const check = isAbusive(message.text);

        const existMatch = await MatchState.exists({matchId});
        if (!existMatch) {
            return res.status(404).json({
                success: false,
                message: "Match not found",
            });
        }

        const abusive = await answerInTime(check, MAX_WAIT_MS);
        if (abusive) {
            return res.status(422).json({ 
                success: false,
                message: "This message breaks the chat rules, so it was not sent.",
            });
        }

        await message.save();
        const saved = message.toJSON();

        eventHandler.emit("chat", matchId, saved);

        if (abusive === null) removeIfAbusive(check, message);

        return res.status(201).json({
            success: true,
            message: saved,
        });

    } catch (error) {

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: Object.values(error.errors)[0].message,
            });
        }

        console.error("[Chat] posting error", error);
        return res.status(500).json({ 
            success: false,
            message: "Something went wrong. Please try again.",
        });

    }
    
}


async function answerInTime(promise, ms) {
    let timer;
    const tooLate = new Promise((resolve) => {
        timer = setTimeout(resolve, ms, null);
    });
    return Promise.race([promise, tooLate]).finally(() => clearTimeout(timer));
}


async function removeIfAbusive(check, message) {
    try {
        if (!(await check)) return;
        await ChatMessage.updateOne({ _id: message._id }, { $set: { removed: true } });
        eventHandler.emit("chatRemoved", message.matchId, String(message._id));
    } catch (error) {
        console.error("An abusive message was not removed:", error);
    }
}


export {getChat, postChat};