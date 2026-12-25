import { createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/axiosInstance.js";

const urlOf = (matchId, path) => `/matches/${encodeURIComponent(matchId)}/${path}`;

export const fetchLeaderboard = createAsyncThunk(
    "prediction/leaderboard",
    async (matchId, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.get(urlOf(matchId, "leaderboard"));
            return data; // { cycle, rows }
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Could not load the leaderboard");
        }
    }
);

// The fan's own predictions, so that a locked prediction is still locked after a page refresh.
export const fetchMyPredictions = createAsyncThunk(
    "prediction/mine",
    async (matchId, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.get(urlOf(matchId, "predictions"));
            return data.predictions;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Could not load your predictions");
        }
    }
);

export const submitPrediction = createAsyncThunk(
    "prediction/submit",
    async ({ matchId, innings, over, bucket }, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.post(urlOf(matchId, "predictions"), { innings, over, bucket });
            return data.prediction;
        } catch (error) {
            // For example "Over 7 has already started". The server decides, not this page.
            return rejectWithValue(error.response?.data?.message || "Not saved. Check your connection and try again.");
        }
    }
);
