import { createSlice } from "@reduxjs/toolkit";
import { fetchChat, sendChatMessage } from "./chatThunks.js";

const MAX_MESSAGES = 200;

const initialState = {
    chatByMatch: {},
};

const chatOf = (state, matchId) => (state.chatByMatch[matchId] ??= {
    status: "loading", // "loading" | "ready" | "failed"
    messages: [],
});


function addMessages(chat, messages) {
    const known = new Set(chat.messages.map((message) => message._id));
    const added = messages.filter((message) => !known.has(message._id));
    if (!added.length) return;
    chat.messages = [...chat.messages, ...added]
        .sort((a, b) => a.at.localeCompare(b.at))
        .slice(-MAX_MESSAGES);
}

const chatSlice = createSlice({

    name: "chat",
    initialState,

    reducers: {
        
        chatMessagesReceived: (state, { payload: { matchId, messages } }) => {
            addMessages(chatOf(state, matchId), messages);
        },
    },

    extraReducers: (builder) => {

        builder
        .addCase(fetchChat.pending, (state, { meta }) => {
            const chat = chatOf(state, meta.arg);
            if (chat.status === "failed") chat.status = "loading";
        })
        .addCase(fetchChat.fulfilled, (state, { payload, meta }) => {
            const chat = chatOf(state, meta.arg);
            addMessages(chat, payload);
            chat.status = "ready";
        })
        .addCase(fetchChat.rejected, (state, { meta }) => {
            const chat = chatOf(state, meta.arg);
            if (chat.status !== "ready") chat.status = "failed";
        });

        builder
        .addCase(sendChatMessage.fulfilled, (state, { payload, meta }) => {
            addMessages(chatOf(state, meta.arg.matchId), [payload]);
        });

    },

});

export const { chatMessagesReceived } = chatSlice.actions;

export const selectChat = (state, matchId) => state.chat.chatByMatch[matchId] ?? null;

export default chatSlice.reducer;