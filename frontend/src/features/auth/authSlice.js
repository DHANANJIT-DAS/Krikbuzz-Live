import { createSlice } from "@reduxjs/toolkit";
import { signUpUser, logInUser, logOutUser, refreshUser } from "./authThunks";


const initialState = {
    user: null,
    accessToken: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
};

const authSlice = createSlice({

    name: "auth",
    initialState,

    reducers: {
        clearError: (state) => {
            state.error = null;
        }
    },

    extraReducers: (builder) => {

        builder
        .addCase(signUpUser.pending, (state) => {
            state.isLoading = true;
            state.error = null;
        })
        .addCase(signUpUser.fulfilled, (state, {payload}) => {
            state.user = payload.user;
            state.accessToken = payload.accessToken;
            state.isAuthenticated = true;
            state.isLoading = false;
        })
        .addCase(signUpUser.rejected, (state, {payload}) => {
            state.error = payload;
            state.isLoading = false;
        });

        builder
        .addCase(logInUser.pending, (state) => {
            state.isLoading = true;
            state.error = null;
        })
        .addCase(logInUser.fulfilled, (state, {payload}) => {
            state.user = payload.user;
            state.accessToken = payload.accessToken;
            state.isAuthenticated = true;
            state.isLoading = false;
        })
        .addCase(logInUser.rejected, (state, {payload}) => {
            state.error = payload;
            state.isLoading = false;
        });

        builder
        .addCase(logOutUser.pending, () => initialState)
        .addCase(logOutUser.fulfilled, () => initialState)
        .addCase(logOutUser.rejected, () => initialState);

        builder
        .addCase(refreshUser.pending, (state) => {
            state.isLoading = true;
            state.error = null;
        })
        .addCase(refreshUser.fulfilled, (state, {payload}) => {
            state.user = payload.user;
            state.accessToken = payload.accessToken;
            state.isAuthenticated = true;
            state.isLoading = false;
        })
        .addCase(refreshUser.rejected, () => initialState);


    },

});

export const { clearError } = authSlice.actions;

export const selectAuth = (state) => state.auth;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectAccessToken = (state) => state.auth.accessToken;
export const selectAuthLoading = (state) => state.auth.isLoading;
export const selectAuthError = (state) => state.auth.error;

export default authSlice.reducer;
