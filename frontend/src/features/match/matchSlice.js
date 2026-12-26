import { createSlice } from "@reduxjs/toolkit";
import { fetchMatch } from "./matchThunks.js";

const MAX_BALLS = 150;

const initialState = {
    matchById: {},
};

const newEntry = () => ({
    status: "loading", // "loading" | "ready" | "notFound" | "failed"
    error: null,
    connection: "connecting", // "connecting" | "live" | "reconnecting"
    matchScore: null,
    balls: [],
    lastSeq: 0,
    fansCount: null,
});


function addBall(entry, ball) {
    if (ball.seq <= entry.lastSeq) return;
    if (entry.balls.length && entry.balls[0].cycle !== ball.cycle) entry.balls = []; // a new match started
    entry.balls.unshift(ball);
    if (entry.balls.length > MAX_BALLS) entry.balls.pop();
    entry.lastSeq = ball.seq;
}


function setScorecard(entry, matchScore) {
    if (!entry.matchScore || matchScore.seq >= entry.matchScore.seq) entry.matchScore = matchScore;
}

function addCommentary(entry, lines) {
    for (const { seq, commentary } of lines) {
        const ball = entry.balls.find((ball) => ball.seq === seq);
        if (ball) ball.commentary = commentary;
    }
}

const matchSlice = createSlice({

    name: "match",
    initialState,

    reducers: {
        
        matchMessagesReceived: (state, { payload: { matchId, messages } }) => {
            const entry = state.matchById[matchId];
            if (!entry) return;
            for (const message of messages) {
                if (message.type === "ball") addBall(entry, message);
                if (message.type === "scorecard") {
                    setScorecard(entry, message.matchScore);
                    entry.fansCount = message.fansCount;
                }
                if (message.type === "commentary") addCommentary(entry, message.lines);
            }
        },

        connectionChanged: (state, { payload: { matchId, connection } }) => {
            if (state.matchById[matchId]) state.matchById[matchId].connection = connection;
        },
    },

    extraReducers: (builder) => {

        builder
        .addCase(fetchMatch.pending, (state, { meta }) => {
            const entry = (state.matchById[meta.arg] ??= newEntry());
            if (!entry.matchScore) entry.status = "loading"; 
            entry.error = null;
        })
        .addCase(fetchMatch.fulfilled, (state, { payload, meta }) => {
            const entry = state.matchById[meta.arg];
            for (const ball of payload.balls) addBall(entry, ball);
            setScorecard(entry, payload.matchScore);
            entry.status = "ready";
        })
        .addCase(fetchMatch.rejected, (state, { payload, meta }) => {
            const entry = state.matchById[meta.arg];
            if (entry.matchScore) return;
            entry.status = payload?.notFound ? "notFound" : "failed";
            entry.error = payload?.message ?? "Could not load the match";
        });

    },

});

export const { matchMessagesReceived, connectionChanged } = matchSlice.actions;

export const selectMatchEntry = (state, matchId) => state.match.matchById[matchId] ?? null;

export default matchSlice.reducer;
