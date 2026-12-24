import { createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/axiosInstance.js";

const chatUrl = (matchId) => `/matches/${encodeURIComponent(matchId)}/chat`;


export const fetchChat = createAsyncThunk(
    "chat/fetch",
    async (matchId, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.get(chatUrl(matchId));
            return data.messages;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Could not load the chat");
        }
    }
);

export const sendChatMessage = createAsyncThunk(
    "chat/send",
    async ({ matchId, text }, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.post(chatUrl(matchId), { text });
            return data.message;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Message not sent. Check your connection and try again.");
        }
    }
);
