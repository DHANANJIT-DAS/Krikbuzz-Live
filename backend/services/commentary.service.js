// AI commentary: one line for every ball. The live feed never waits for it.
//
//   1. Fans get every ball at once, with its plain text. Here the ball is only put in a list.
//   2. Every 15 seconds the waiting balls go to the AI, all of them in ONE call.
//   3. The lines are saved with Ball.attachCommentary(), and then sent to the fans.
//
// Call startCommentaryService() once in index.js: after connectDB(), before startDemo().


import { askAI, MODEL } from "../ai-commentary/commentary.js";
import Ball from "../models/ball.model.js";
import { eventHandler, isWatched } from "../socket/match.socket.js";

const MAX_PER_CALL = 20; // the most balls in one AI call
const MAX_WAITING = 60;  // older balls keep their plain text. The dashboard starts with 60 balls.
const MAX_TRIES = 2;     // a ball whose line is refused by the guard gets one more chance
const LONGEST_PAUSE_MS = 5 * 60_000;
const COMMENTARY_INTERVAL_MS = 15000;

const waiting = new Map(); // match id -> [{ ball, tries }], oldest first

export function startCommentaryService() {
    if (!process.env.GEMINI_API_KEY) {
        console.warn("AI commentary is off: GEMINI_API_KEY is not set. Fans see the plain text.");
        return;
    }
    const everyMs = Number(COMMENTARY_INTERVAL_MS);
    let failures = 0;

    eventHandler.on("ball", async (matchId, ball) => {
        const isNew = !waiting.has(matchId);
        addToList(matchId, [{ ball, tries: 0 }]);
        if (isNew) await loadRemaining(matchId, ball.seq);
    });

    const again = (ms) => setTimeout(async () => {
        try {
            for (const matchId of waiting.keys()) await writeCommentary(matchId);
            failures = 0;
            again(everyMs);
        } catch (error) {
            // The match goes on with the plain text. The balls are still in the list for the next try.
            failures += 1;
            const pause = Math.min(Math.max(error.retryAfterMs ?? 0, everyMs * 2 ** failures), LONGEST_PAUSE_MS);
            console.warn(`AI commentary (${MODEL}) failed, next try in ${Math.round(pause / 1000)} s:`, error.message);
            again(pause);
        }
    }, ms).unref(); // this timer must not keep a stopping server alive

    again(everyMs); // the next round starts only when this one is finished, so there is never more than one call
}

function addToList(matchId, items) {
    const list = [...(waiting.get(matchId) ?? []), ...items].sort((a, b) => a.ball.seq - b.ball.seq);
    waiting.set(matchId, list.slice(-MAX_WAITING));
}

// After a server restart the list is empty, so the balls that still have no commentary come from
// the database. This runs only once for each match, at its first ball.
async function loadRemaining(matchId, seq) {
    const balls = await Ball.find({ matchId, seq: { $gte: seq - MAX_WAITING, $lt: seq }, commentary: null }).lean();
    addToList(matchId, balls.map((ball) => ({ ball, tries: 0 })));
}

async function writeCommentary(matchId) {
    if (!isWatched(matchId)) return; // nobody would read it, so do not spend a call
    const batch = waiting.get(matchId).splice(-MAX_PER_CALL); // the newest first: fans look at them now
    if (!batch.length) return;

    let lines;
    try {
        lines = await askAI(batch.map(({ ball }) => ball));
    } catch (error) {
        addToList(matchId, batch);
        throw error;
    }

    const done = new Set(lines.map(({ seq }) => seq));
    addToList(matchId, batch
        .filter(({ ball, tries }) => !done.has(ball.seq) && tries + 1 < MAX_TRIES)
        .map(({ ball, tries }) => ({ ball, tries: tries + 1 })));

    const at = new Date().toISOString();
    const saved = await Promise.all(lines.map(({ seq, text }) => Ball.attachCommentary(matchId, seq, { text, model: MODEL })));
    const toSend = lines.filter((_, i) => saved[i]).map(({ seq, text }) => ({ seq, commentary: { text, at } }));
    if (toSend.length) eventHandler.emit("commentary", matchId, toSend);
}
