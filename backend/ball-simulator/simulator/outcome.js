import { BALLS_PER_INNINGS, phaseOf } from "./constants.js";
import { pickWeighted, gaussian } from "./random.js";
import { chooseBowler } from "./bowling.js";
import { pickXI } from "./playingXI.js";
import * as P from "./probabilities.js";

const index = Object.fromEntries(P.OUTCOMES.map((name, i) => [name, i]));
const weights = new Float64Array(P.OUTCOMES.length);

const AVERAGE_RUN_RATE = 8.8;
const AVERAGE_WICKETS = 6.3;

const PITCH_SPREAD = 0.15; // how much pitches differ between matches
const CAUTION = 0.11; // how much each extra lost wicket slows the batters
const WICKET_COST = 2; // how fast wickets fall when batters take risks

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

export function nextOutcome(state, rng = Math.random) {

    const setup = state.status === "live" ? null : newMatchSetup(state, rng);
    const pitch = setup ? setup.pitch : state.pitch;
    
    const teams = setup?.teams ?? state.teams;

    // Before the first ball of a match there is no innings yet, so describe one.
    const innings = setup ? firstBallOf(state, setup) : state.innings.at(-1);
    const bowlingTeam = teams[innings.bowlingTeam];

    const bowler = innings.bowler ?? chooseBowler(bowlingTeam, innings, rng);
    const style = bowlingTeam.players[bowler].bowls;

    fillWeights(innings, pitch);
    const outcome = {
        bowler,
        type: "legal", // "legal" | "wide" | "noBall"
        bat: 0,
        byes: 0,
        legByes: 0,
        wideRuns: 0,
        boundary: false,
        wicket: null,
    };
    if (setup) outcome.setup = setup;

    const picked = pickOutcome(rng);

    switch (picked) {

        case "wide": {
            outcome.type = 'wide';
            const r = rng();
            
            if (style === "spin" && r < P.WIDE_STUMPED_CHANCE * 2) {
                outcome.wicket = { kind: "stumped", who: "striker", end: "striker", fielder: keeperOf(bowlingTeam) };
            } else if (r > 1 - P.WIDE_RUN_OUT_CHANCE) {
                outcome.wicket = runOut(bowlingTeam, rng);
            } else {
                outcome.wideRuns = pickWeighted(P.WIDE_EXTRA_RUNS, rng);
                outcome.boundary = outcome.wideRuns === 4;
            }
            break;
        }

        case "noBall":
            outcome.type = "noBall";
            if (rng() < P.NO_BALL_RUN_OUT_CHANCE) {
                outcome.wicket = runOut(bowlingTeam, rng);
            } else {
                outcome.bat = pickWeighted(P.NO_BALL_BAT_RUNS, rng);
                outcome.boundary = outcome.bat >= 4;
            }
            break;

        case "bye":
            outcome.byes = pickWeighted(P.BYE_RUNS, rng);
            outcome.boundary = outcome.byes === 4;
            break;

        case "legBye":
            outcome.legByes = pickWeighted(P.LEG_BYE_RUNS, rng);
            outcome.boundary = outcome.legByes === 4;
            break;

        case "runOut":
            outcome.bat = pickWeighted(P.RUN_OUT_COMPLETED_RUNS, rng);
            outcome.wicket = runOut(bowlingTeam, rng);
            break;

        case "wicket":
            outcome.wicket = bowlerWicket(bowlingTeam, bowler, style, rng);
            break;

        default:
            outcome.bat = Number(picked);
      
        outcome.boundary = outcome.bat === 4 || outcome.bat === 6;
    }

    return outcome;
}

function fillWeights(innings, pitch) {
    const phase = phaseOf(innings.legalBalls);
    const position = innings.striker < 3 ? "top" : innings.striker < 7 ? "middle" : "tail";
    weights.set(innings.freeHit ? P.FREE_HIT_COUNTS : P.BALL_COUNTS[phase][position]);

    const risk = riskLevel(innings);
    weights[index["4"]] *= pitch * risk;
    weights[index["6"]] *= pitch * risk;
    weights[index["0"]] /= pitch;
    weights[index.wicket] *= risk ** WICKET_COST / pitch;
}


function riskLevel(innings) {
    
    const usualWickets = (innings.legalBalls / BALLS_PER_INNINGS) * AVERAGE_WICKETS;
    const caution = clamp(1 - CAUTION * (innings.wickets - usualWickets), 0.7, 1.15);
    if (!innings.target) return caution;

    const ballsLeft = BALLS_PER_INNINGS - innings.legalBalls;
    const requiredRate = ((innings.target - innings.runs) / ballsLeft) * 6;
    return caution * clamp(requiredRate / AVERAGE_RUN_RATE, 0.8, 1.4);

}

function pickOutcome(rng) {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i];
    let r = rng() * total;
    for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r < 0) return P.OUTCOMES[i];
    }
    return "0";
}

function bowlerWicket(team, bowler, style, rng) {
    const kind = pickWeighted(P.WICKET_KINDS[style], rng);
    let fielder = null;
    if (kind === "caught") fielder = randomFielder(team, bowler, rng);
    if (kind === "stumped") fielder = keeperOf(team);
    return { kind, who: "striker", end: "striker", fielder };
}


function runOut(team, rng) {
    return {
        kind: "run out",
        who: rng() < 0.5 ? "striker" : "nonStriker",
        end: rng() < 0.5 ? "striker" : "nonStriker", // where the stumps were broken
        fielder: randomFielder(team, null, rng),
    };
}

const keeperOf = (team) => team.players.findIndex((p) => p.keeper);

// The keeper takes more catches than any other fielder, so give him extra weight.
function randomFielder(team, except, rng) {
    const options = [];
    team.players.forEach((p, i) => {
        if (i !== except) options.push([i, p.keeper ? 2.5 : 1]);
    });
    return pickWeighted(options, rng);
}


function drawTeams(state, rng) {
    const { pool } = state;
    if (pool.length === 2) return pool;
    const last = state.cycle > 0 ? state.teams.map((team) => team.id) : [];
    for (;;) {
        const a = Math.floor(rng() * pool.length);
        let b = Math.floor(rng() * (pool.length - 1));
        if (b >= a) b += 1;
        if (!(last.includes(pool[a].id) && last.includes(pool[b].id))) return [pool[a], pool[b]];
    }
}

function newMatchSetup(state, rng) {
    const setup = {
        ...(state.pool && { teams: drawTeams(state, rng).map((squad) => pickXI(squad, rng)) }),
        tossWinner: rng() < 0.5 ? 0 : 1,
        decision: rng() < P.TOSS_FIELD_CHANCE ? "field" : "bat",
        pitch: Math.round(clamp(1 + gaussian(rng) * PITCH_SPREAD, 0.65, 1.45) * 1000) / 1000,
    };
    return state.plan?.toss ? { ...setup, ...state.plan.toss } : setup;
}

export function battingFirst({ tossWinner, decision }) {
    return decision === "bat" ? tossWinner : 1 - tossWinner;
}

function firstBallOf(state, setup) {
    return {
        bowlingTeam: 1 - battingFirst(setup),
        legalBalls: 0, runs: 0, wickets: 0, striker: 0, freeHit: false, target: null,
        bowler: null, lastBowlerId: null, bowling: [],
    };
}
