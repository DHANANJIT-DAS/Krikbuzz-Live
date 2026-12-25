import { createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/axiosInstance.js";

const askUrl = (matchId) => `/matches/${encodeURIComponent(matchId)}/ask`;

// The fan's own old questions, so they are still there after a refresh and on his other devices.
export const fetchQuestions = createAsyncThunk(
    "ask/fetch",
    async (matchId, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.get(askUrl(matchId));
            return data.questions;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Could not load your questions");
        }
    }
);

export const askMatch = createAsyncThunk(
    "ask/send",
    async ({ matchId, question }, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.post(askUrl(matchId), { question });
            return data;
        } catch (error) {
            // 400, 429 and 503: the server sends a sentence for the fan.
            return rejectWithValue(error.response?.data?.message || "No answer. Check your connection and try again.");
        }
    }
);
