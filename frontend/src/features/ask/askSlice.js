import { createSlice } from "@reduxjs/toolkit";
import { logOutUser } from "@/features/auth/authThunks";
import { askMatch, fetchQuestions } from "./askThunks";

const initialState = {
    byMatch: {}, // match id -> { status, questions }
};

const entryOf = (state, matchId) => (state.byMatch[matchId] ??= {
    status: "loading", // "loading" | "ready" | "failed"
    questions: [],     // { id, question, answer, teams, innings, overs, at }, oldest first
});

// A question can come twice: as the answer of the POST and in the list from the server.
function addQuestions(entry, questions) {
    const known = new Set(entry.questions.map(({ id }) => id));
    entry.questions = [...entry.questions, ...questions.filter(({ id }) => !known.has(id))]
        .sort((a, b) => a.at.localeCompare(b.at));
}

const askSlice = createSlice({

    name: "ask",
    initialState,
    reducers: {},

    extraReducers: (builder) => {

        builder
        .addCase(fetchQuestions.pending, (state, { meta }) => {
            const entry = entryOf(state, meta.arg);
            if (entry.status === "failed") entry.status = "loading"; // "Try again" was pressed
        })
        .addCase(fetchQuestions.fulfilled, (state, { payload, meta }) => {
            const entry = entryOf(state, meta.arg);
            addQuestions(entry, payload);
            entry.status = "ready";
        })
        .addCase(fetchQuestions.rejected, (state, { meta }) => {
            const entry = entryOf(state, meta.arg);
            if (entry.status !== "ready") entry.status = "failed"; // keep the questions we already have
        })
        .addCase(askMatch.fulfilled, (state, { payload, meta }) => {
            addQuestions(entryOf(state, meta.arg.matchId), [payload.answered]);
        })
        // The questions are private. The next user of this browser must not see them.
        .addCase(logOutUser.pending, () => initialState);

    },

});

const NOTHING = { status: "loading", questions: [] };
export const selectQuestions = (state, matchId) => state.ask.byMatch[matchId] ?? NOTHING;

export default askSlice.reducer;
