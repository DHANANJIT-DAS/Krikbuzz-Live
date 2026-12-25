import { createSlice } from "@reduxjs/toolkit";
import { logOutUser } from "@/features/auth/authThunks";
import { fetchLeaderboard, fetchMyPredictions, submitPrediction } from "./predictionThunks";

const initialState = {
    byMatch: {}, // match id -> { picks, board }
};

const entryOf = (state, matchId) => (state.byMatch[matchId] ??= {
    picks: {},   // overKey -> the fan's own prediction. `points` is null until the over ends.
    board: null, // { cycle, innings, over, rows }
});

// Over 3 of the second innings of the fifth demo match -> "5-2-3"
export const overKey = ({ cycle, innings, over }) => `${cycle}-${innings}-${over}`;

const position = ({ cycle, innings, over }) => cycle * 10_000 + innings * 100 + over;

const predictionSlice = createSlice({

    name: "prediction",
    initialState,

    reducers: {
        // The socket hook sends the leaderboard messages here. The server sends one after every over:
        // the result of the over, what each bucket won, and the new rows.
        leaderboardsReceived(state, { payload: { matchId, messages } }) {
            const entry = entryOf(state, matchId);
            for (const { cycle, innings, over, runs, points, rows } of messages) {
                const pick = entry.picks[overKey({ cycle, innings, over })];
                if (pick) {
                    pick.points = points[pick.bucket];
                    pick.runs = runs;
                }
                const board = { cycle, innings, over, rows };
                if (!entry.board || position(board) >= position(entry.board)) entry.board = board;
            }
        },
    },

    extraReducers: (builder) => {

        builder
        .addCase(submitPrediction.fulfilled, (state, { payload, meta }) => {
            entryOf(state, meta.arg.matchId).picks[overKey(payload)] = payload;
        })
        .addCase(fetchMyPredictions.fulfilled, (state, { payload, meta }) => {
            const { picks } = entryOf(state, meta.arg);
            for (const pick of payload) picks[overKey(pick)] = pick;
        })
        .addCase(fetchLeaderboard.fulfilled, (state, { payload: { cycle, rows }, meta }) => {
            const entry = entryOf(state, meta.arg);
            // The latest over that any of these fans predicted.
            const last = rows.map((row) => row.last).sort((a, b) => position({ cycle, ...b }) - position({ cycle, ...a }))[0];
            const board = { cycle, innings: last?.innings ?? 1, over: last?.over ?? 0, rows };
            // The socket may have brought a newer one while this was loading.
            if (!entry.board || position(board) >= position(entry.board)) entry.board = board;
        })
        // The next user of this browser must not see the predictions of the last one.
        .addCase(logOutUser.pending, (state) => {
            for (const entry of Object.values(state.byMatch)) entry.picks = {};
        });

    },

});

export const { leaderboardsReceived } = predictionSlice.actions;

const NOTHING = { picks: {}, board: null };
export const selectPredictions = (state, matchId) => state.prediction.byMatch[matchId] ?? NOTHING;

export default predictionSlice.reducer;
