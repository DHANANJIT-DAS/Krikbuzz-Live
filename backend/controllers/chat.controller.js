import Ball from "../models/ball.model.js";
import ChatMessage from "../models/chat.model.js";
import MatchState from "../models/match.model.js";
import { eventHandler } from "../socket/match.socket.js";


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

        const existMatch = await MatchState.exists({matchId});
        if (!existMatch) {
            return res.status(404).json({
                success: false,
                message: "Match not found",
            });
        }

        await message.save();
        const saved = message.toJSON();

        eventHandler.emit("chat", matchId, saved);
        return res.status(201).json({
            success: true,
            message,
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


export {getChat, postChat};