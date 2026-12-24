import { createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/axiosInstance.js";


export const fetchMatch = createAsyncThunk (
    "match/fetch",
    async (matchId, { rejectWithValue }) => {
        try {
            const { data } = await apiClient.get(`/matches/${encodeURIComponent(matchId)}`);
            return data; // { match, balls }
        } catch (error) {
            return rejectWithValue({
                notFound: error.response?.status === 404,
                message: error.response?.data?.message || "Could not load the match",
            });
        }
    }
);