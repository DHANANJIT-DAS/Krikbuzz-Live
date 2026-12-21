import { createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "@/api/axiosInstance.js";


export const signUpUser = createAsyncThunk(
    "auth/signup",
    async (credentials, {rejectWithValue}) => {
        try {
            const { data } = await apiClient.post("/auth/signup", credentials);
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Sign Up failed");
        }
    }
);

export const logInUser = createAsyncThunk(
    "auth/login",
    async (credentials, {rejectWithValue}) => {
        try {
            const { data } = await apiClient.post("/auth/login", credentials);
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Log In failed");
        }
    }
);

export const logOutUser = createAsyncThunk(
    "auth/logout",
    async (_, {rejectWithValue}) => {
        try {
            const { data } = await apiClient.post("/auth/logout");
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Log Out failed");
        }
    }
);

export const refreshUser = createAsyncThunk(
    "auth/refresh",
    async (_, {rejectWithValue}) => {
        try {
            const { data } = await apiClient.post("/auth/refresh");
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Session expired");
        }
    }
);