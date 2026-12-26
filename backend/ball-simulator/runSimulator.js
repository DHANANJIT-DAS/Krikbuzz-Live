import { eventHandler } from "../socket/match.socket.js";
import Ball from "../models/ball.model.js";
import MatchState from "../models/match.model.js";
import Team from "../models/team.model.js";
import { MatchSimulator } from "./simulator/engine.js";
import { allTeams, loadTeams } from "./simulator/teamLoader.js";


const intervalMs = 2500;
const running = new Map();



async function saveBall(matchId, { ball, outcome, state }) {
    const { pool, ...small } = state;
    await Ball.record({ ...ball, matchId }, outcome);
    await MatchState.updateOne({ matchId }, { $set: { state: small } }, { upsert: true });
}


async function loadMatch(matchId) {
    const saved = await MatchState.findOne({ matchId }).lean();
    if (!saved) return null;
    const later = await Ball.find({ matchId, seq: { $gt: saved.state.seq } }).select('+outcome').sort({ seq: 1 }).lean();
    return { state: saved.state, laterOutcomes: later.map((ball) => ball.outcome) };
}


export async function startMatch({ matchId, teamCodes, toss }) {

    if (typeof matchId !== "string" || !/^[\w-]{1,64}$/.test(matchId)) {
        throw problem(400, "matchId may only have letters, numbers, - and _ (64 at most)");
    }

    if (matchId === "demo") throw problem(400, `"demo" is the endless match. Choose another id`);
    if (!Array.isArray(teamCodes) || teamCodes.length !== 2 || !teamCodes.every((code) => typeof code === "string")) {
        throw problem(400, "teamCodes must be a list of two team codes");
    }
    const plan = toss ? { toss: readToss(toss, teamCodes) } : null;

    const teams = await loadTeams(Team, teamCodes);
    if (teams[0].id === teams[1].id) throw problem(400, "A team cannot play against itself");

    const saved = await MatchState.findOne({ matchId }).lean();
    if (saved?.state.status === "completed") throw problem(409, `Match "${matchId}" has already finished`);
    if (saved && !saved.state.teams.every((team, i) => team.id === teams[i].id)) {
        throw problem(409, `Match "${matchId}" already exists with other teams`);
    }
    return play(matchId, { teams, plan, playOnce: true });

}

export function startDemo(matchId = "demo") {
    return play(matchId, { teams: allTeams() });
}

export async function resumeMatches() {

    const unfinished = await MatchState.find({
        matchId: { $ne: "demo" }, 
        "state.status": "live" 
    }).lean();

    for (const { matchId, state } of unfinished) await play(matchId, { teams: state.teams, playOnce: true });
    return unfinished.length;
}

export async function stopAll() {
    await Promise.all([...running.values()].map((simulator) => simulator.stop()));
    running.clear();
}


async function play(matchId, options) {
    let simulator = running.get(matchId);
    if (!simulator) {
        simulator = new MatchSimulator({ matchId, intervalMs, saveTimeoutMs: 8000, store: { load: loadMatch, save: saveBall }, ...options });
        running.set(matchId, simulator);
        for (const event of ["ball", "over", "innings", "match", "saveFailed"]) {
            simulator.on(event, (data) => eventHandler.emit(event, matchId, data, simulator.state));
        }
        simulator.on("saveFailed", ({ seq, error }) => console.error(`Ball ${seq} of "${matchId}" was not saved, trying again:`, error.message));
        if (options.playOnce) simulator.on("match", () => running.delete(matchId));
    }
    try {
        await Ball.init();
        await simulator.start();
    } catch (error) {
        running.delete(matchId);
        throw error;
    }
    return simulator;
}


function readToss({ winner, decision }, teamCodes) {
    const tossWinner = teamCodes.indexOf(winner);
    if (tossWinner === -1) throw problem(400, "toss.winner must be one of the two teamIds");
    if (decision !== "bat" && decision !== "field") throw problem(400, `toss.decision must be "bat" or "field"`);
    return { tossWinner, decision };
}

const problem = (status, message) => Object.assign(new Error(message), { status });
