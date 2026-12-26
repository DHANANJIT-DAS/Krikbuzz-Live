import { createSlice } from "@reduxjs/toolkit";
import { fetchChat, sendChatMessage } from "./chatThunks.js";

const MAX_MESSAGES = 200;
const HISTORY_SIZE = 50;

const initialState = {
    chatByMatch: {},
};

const chatOf = (state, matchId) => (state.chatByMatch[matchId] ??= {
    status: "loading", // "loading" | "ready" | "failed"
    messages: [],
    sending: [],
});


function addMessages(chat, messages) {
    const known = new Map(chat.messages.map((message) => [message._id, message]));
    for (const message of messages) {
        const mine = known.get(message._id);
        if (mine && message.removed) Object.assign(mine, { text: "", removed: true });
    }
    const added = messages.filter((message) => !known.has(message._id));
    if (!added.length) return;
    chat.messages = [...chat.messages, ...added]
        .sort((a, b) => a.at.localeCompare(b.at))
        .slice(-MAX_MESSAGES);
}

const removeSending = (chat, _id) => {
    chat.sending = chat.sending.filter((message) => message._id !== _id);
};

const chatSlice = createSlice({

    name: "chat",
    initialState,

    reducers: {
        
        chatMessagesReceived: (state, { payload: { matchId, messages } }) => {
            const chat = chatOf(state, matchId);
            addMessages(chat, messages.filter((message) => message.type === "chat"));

            for (const { userId, text } of messages) {
                const index = chat.sending.findIndex((mine) => mine.userId === userId && mine.text === text);
                if (index !== -1) chat.sending.splice(index, 1);
            }

            for (const { _id } of messages.filter((message) => message.type === "chatRemoved")) {
                const message = chat.messages.find((message) => message._id === _id);
                if (message) Object.assign(message, { text: "", removed: true });
            }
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

            const ids = new Set(payload.map((message) => message._id));
            const newest = payload.at(-1)?.at ?? "";
            const oldest = payload.length < HISTORY_SIZE ? "" : payload[0].at;
            chat.messages = chat.messages.filter(({ _id, at }) => ids.has(_id) || at > newest || at < oldest);

            addMessages(chat, payload);
            chat.status = "ready";
        })
        .addCase(fetchChat.rejected, (state, { meta }) => {
            const chat = chatOf(state, meta.arg);
            if (chat.status !== "ready") chat.status = "failed";
        });


        builder
        .addCase(sendChatMessage.pending, (state, { meta }) => {
            const { matchId, text, userId } = meta.arg;
            chatOf(state, matchId).sending.push({ _id: meta.requestId, userId, text });
        })
        .addCase(sendChatMessage.fulfilled, (state, { payload, meta }) => {
            const chat = chatOf(state, meta.arg.matchId);
            removeSending(chat, meta.requestId);
            addMessages(chat, [payload]);
        })
        .addCase(sendChatMessage.rejected, (state, { meta }) => {
            removeSending(chatOf(state, meta.arg.matchId), meta.requestId);
        });

    },

});

export const { chatMessagesReceived } = chatSlice.actions;

export const selectChat = (state, matchId) => state.chat.chatByMatch[matchId] ?? null;

export default chatSlice.reducer;