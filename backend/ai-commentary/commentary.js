// The AI call for commentary: give it some balls, get back one line for each.
//
//   const lines = await askAI([ball1, ball2]);   // [{ seq: 1, text: "..." }, ...]
//
// It throws if the call fails. `error.retryAfterMs` says how long to wait before the next try.
// Nothing here touches the database or the sockets.

import { GoogleGenAI } from "@google/genai";

// Free limits are counted for each model. With its own model, commentary cannot use up the
// calls that the chat moderation needs.
export const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TIMEOUT_MS = 20_000; // nobody waits for this call, so it may be slow

// Made on first use, so the server can start (and the match can run) without a key.
let client;
function getClient() {
    if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set in .env");
    client ??= new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        // Only the tests set this. It sends the calls to a fake server.
        ...(process.env.GEMINI_BASE_URL && { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } }),
    });
    return client;
}

const RULES = `You are a lively cricket commentator.
You receive a JSON list of balls. Write exactly one line of commentary for each ball.

Rules:
- Use only the facts given for that ball. They are all you know.
- Say what happened: the runs, the wicket and how he got out, the wide or the no-ball.
- Never invent a shot, a direction, a fielding position, a speed, a record or a statistic.
- Never write digits. You may say "four" or "six" only when the event says so.
- Never mention a player who is not in the event of that ball.
- At most 20 words for each line, in simple English. No emoji and no hashtags.
- Do not start every line in the same way.
- Return each line with the same seq as its ball.`;

const ANSWER_SHAPE = {
    type: "array",
    items: {
        type: "object",
        properties: { seq: { type: "integer" }, text: { type: "string" } },
        required: ["seq", "text"],
    },
};

// The AI sees only this, not the whole ball. What it does not see (the score, the target, the
// averages), it cannot misquote.
export function factsOf(ball) {
    return {
        seq: ball.seq,
        event: ball.text, // for example "Dushmantha Chameera to Shreyas Iyer: SIX"
        battingTeam: ball.battingTeam,
        endOfOver: Boolean(ball.overSummary),
        result: ball.matchEnd?.text ?? null,
    };
}

export async function askAI(balls) {
    let answer;
    try {
        answer = await getClient().interactions.create(
            {
                model: MODEL,
                system_instruction: RULES,
                input: JSON.stringify(balls.map(factsOf)),
                response_format: { type: "text", mime_type: "application/json", schema: ANSWER_SHAPE },
                generation_config: { thinking_level: "minimal" }, // a short line needs no long thinking
                store: false, // do not keep our requests on Google's servers
            },
            { timeout: TIMEOUT_MS, maxRetries: 0 }, // the service decides when to try again
        );
    } catch (error) {
        error.retryAfterMs = retryAfterMs(error);
        throw error;
    }
    return checkLines(JSON.parse(answer.output_text), balls);
}

// ------------------------------------------------------------------ the guard

// Never trust the answer. A line is kept only if it belongs to a ball we sent and agrees with it.
// A ball whose line is thrown away still has its plain `text`, so fans always see something true.
export function checkLines(lines, balls) {
    if (!Array.isArray(lines)) return [];
    const open = new Map(balls.map((ball) => [ball.seq, ball]));
    const players = new Set(balls.flatMap((ball) => [ball.bowler, ball.striker]).map(({ name }) => name.split(" ").at(-1)));
    const good = [];
    for (const line of lines) {
        const ball = open.get(line?.seq);
        if (!ball || typeof line.text !== "string") continue;
        const text = line.text.replace(/\s+/g, " ").trim();
        if (!text || text.length > 200 || !agreesWith(text, ball, players)) continue;
        open.delete(ball.seq); // one line for each ball
        good.push({ seq: ball.seq, text });
    }
    return good;
}

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const STATISTICS = /\b(fifty|half-century|century|hundred|hat-trick|record)\b/i;

// If the line says this -> then this must be true for the ball.
const CLAIMS = [
    [/\b(OUT|[Dd]ismissed|[Dd]eparts|[Ii]s gone|[Hh]as to go)\b/, (ball) => ball.wicket],
    [/\b(boundary|maximum)\b/i, (ball) => ball.boundary],
    [/\b(bowled him|clean bowled|castled)\b/i, (ball) => ball.wicket?.kind === "bowled"],
    [/\b(caught|catch)\b/i, (ball) => ball.wicket?.kind.startsWith("caught")],
    [/\b(lbw|leg before)\b/i, (ball) => ball.wicket?.kind === "lbw"],
    [/\brun[- ]out\b/i, (ball) => ball.wicket?.kind === "run out"],
    [/\b(stumped|stumping)\b/i, (ball) => ball.wicket?.kind === "stumped"],
    [/\bwide\b/i, (ball) => ball.delivery === "wide"],
    [/\bno[- ]ball\b/i, (ball) => ball.delivery === "noBall"],
    [/\bfree[- ]hit\b/i, (ball) => ball.freeHit || ball.delivery === "noBall"],
];

function agreesWith(text, ball, players) {
    if (/\d/.test(text) || STATISTICS.test(text)) return false;
    if (CLAIMS.some(([words, isTrue]) => words.test(text) && !isTrue(ball))) return false;

    // Many balls go in one call, so the AI could give this ball a player of another one.
    const words = text.match(/[\p{L}'-]+/gu) ?? [];
    if (words.some((word) => players.has(word.replace(/'s$/, "")) && !ball.text.includes(word.replace(/'s$/, "")))) return false;

    const runs = [ball.runs.bat, ball.runs.total, ball.runs.extras];
    return (text.toLowerCase().match(/[a-z]+/g) ?? []).every((word) => !(word in NUMBERS) || runs.includes(NUMBERS[word]));
}

// How long to wait after a failure. A 429 ("too many requests") usually says how long.
function retryAfterMs(error) {
    const header = Number(error?.headers?.get?.("retry-after"));
    if (header > 0) return header * 1000;
    const inBody = `${error?.body ?? ""} ${error?.message ?? ""}`.match(/(?:retryDelay\W+|retry in )(\d+(?:\.\d+)?)\s*s/i);
    if (inBody) return Math.ceil(Number(inBody[1]) * 1000);
    return error?.status === 429 ? 60_000 : 15_000;
}
