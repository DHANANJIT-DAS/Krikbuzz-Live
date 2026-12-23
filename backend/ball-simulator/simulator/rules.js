import { BALLS_PER_INNINGS, MAX_WICKETS, OVERS, bucketFor, oversText, runRate } from "./constants.js";
import { battingFirst } from "./outcome.js";


export function createState(matchId, teams, plan = null) {
    return {
        matchId,
        teams: teams.slice(0, 2),
        ...((teams.length > 2 || teams.some((team) => team.players.length > 11)) && { pool: teams }),
        ...(plan && { plan }),
        seq: 0,
        cycle: 0,
        status: "upcoming", // "upcoming" | "live" | "completed"
        toss: null,
        pitch: 1,
        innings: [],
        result: null,
        previousResult: null,
    };
}

export function applyBall(state, outcome) {
    if (state.status !== "live") startMatch(state, outcome.setup);

    const innings = state.innings.at(-1);
    if (innings.bowler === null) startOver(state, innings, outcome.bowler);

    const wasFreeHit = innings.freeHit;
    const o = applyLaws(innings, outcome);
    const isLegal = o.type === "legal";
    const penalty = isLegal ? 0 : 1; 
    const total = penalty + o.bat + o.byes + o.legByes + o.wideRuns;

    const striker = innings.batting[innings.striker];
    const nonStriker = innings.batting[innings.nonStriker];
    const bowler = innings.bowling[innings.bowlerFigures];
    const ballNumber = (innings.legalBalls % 6) + 1;

 
    innings.runs += total;
    innings.extras.wides += o.type === "wide" ? 1 + o.wideRuns : 0;
    innings.extras.noBalls += o.type === "noBall" ? 1 : 0;
    innings.extras.byes += o.byes;
    innings.extras.legByes += o.legByes;
    innings.partnership.runs += total;

    striker.runs += o.bat;
    if (o.type !== "wide") striker.balls += 1;
    if (o.boundary && o.bat === 4) striker.fours += 1;
    if (o.boundary && o.bat === 6) striker.sixes += 1;

    const bowlerRuns = total - o.byes - o.legByes;
    bowler.runs += bowlerRuns;
    if (o.type === "wide") bowler.wides += 1;
    if (o.type === "noBall") bowler.noBalls += 1;

    innings.over.deliveries += 1;
    innings.over.runs += total;
    innings.over.bowlerRuns += bowlerRuns;

    if (isLegal) {
        innings.legalBalls += 1;
        innings.partnership.balls += 1;
        bowler.legalBalls += 1;
    }

  
    innings.freeHit = o.type === "noBall" || (wasFreeHit && o.type === "wide");

    if (!o.boundary && (o.bat + o.byes + o.legByes + o.wideRuns) % 2 === 1) swapEnds(innings);


    const wicket = o.wicket ? takeWicket(state, innings, o.wicket, { striker, nonStriker, bowler }) : null;

    const ball = {
        type: "ball",
        seq: ++state.seq,
        matchId: state.matchId,
        cycle: state.cycle,
        innings: state.innings.length,
        over: Math.floor((innings.legalBalls - (isLegal ? 1 : 0)) / 6) + 1,
        ball: ballNumber,
        battingTeam: state.teams[innings.battingTeam].name,
        bowlingTeam: state.teams[innings.bowlingTeam].name,
        striker: { id: striker.id, name: striker.name },
        nonStriker: { id: nonStriker.id, name: nonStriker.name },
        bowler: { id: bowler.id, name: bowler.name },
        delivery: o.type,
        freeHit: wasFreeHit,
        boundary: o.boundary,
        runs: { bat: o.bat, extras: total - o.bat, total },
        extras: {
            wides: o.type === "wide" ? 1 + o.wideRuns : 0,
            noBalls: o.type === "noBall" ? 1 : 0,
            byes: o.byes,
            legByes: o.legByes,
        },
        wicket,
        label: labelFor(o, total),
        text: "",
        score: scoreOf(innings),
        overSummary: null,
        inningsEnd: null,
        matchEnd: null,
    };
    ball.text = describe(ball);


    const reason = inningsEndReason(innings);
    const overDone = isLegal && innings.legalBalls % 6 === 0;
    if (overDone || reason) ball.overSummary = endOver(innings, bowler, ball.over, state, overDone);
    if (reason) {
        innings.endReason = reason;
        ball.inningsEnd = { innings: ball.innings, reason, runs: innings.runs, wickets: innings.wickets, overs: oversText(innings.legalBalls) };
        if (state.innings.length === 1) {
            state.innings.push(newInnings(state, innings.bowlingTeam, innings.runs + 1));
        } else {
            state.status = "completed";
            state.result = resultOf(state);
            ball.matchEnd = state.result;
        }
    }
    return ball;
}


function applyLaws(innings, outcome) {
    let o = outcome;

    if (o.wicket && !isOutAllowed(o.wicket.kind, o.type, innings.freeHit)) {
        o = { ...o, wicket: null };
    }

    if (innings.target) {
        
        const needed = innings.target - innings.runs;
        const penalty = o.type === "legal" ? 0 : 1;
        if (penalty >= needed) {
            return { ...o, bat: 0, byes: 0, legByes: 0, wideRuns: 0, boundary: false, wicket: null };
        }
        const more = needed - penalty;
        if (o.bat + o.byes + o.legByes + o.wideRuns >= more) {
            o = { ...o, wicket: null };
           
            if (!o.boundary) {
                for (const key of ["bat", "byes", "legByes", "wideRuns"]) o[key] = Math.min(o[key], more);
            }
        }
    }
    return o;
}

export function isOutAllowed(kind, type, freeHit) {
    if (kind === "run out") return true;
    if (type === "noBall" || freeHit) return false;
    if (type === "wide") return kind === "stumped" || kind === "hit wicket";
    return true;
}

function takeWicket(state, innings, { kind, who, end, fielder }, { striker, nonStriker, bowler }) {
    const out = who === "striker" ? striker : nonStriker;
    const fielderName = fielder === null ? null : state.teams[innings.bowlingTeam].players[fielder].name;
    const byBowler = kind !== "run out";

    out.out = true;
    out.howOut = howOut(kind, bowler.name, fielderName);
    innings.wickets += 1;
    innings.over.wickets += 1;
    if (byBowler) bowler.wickets += 1;
    innings.fallOfWickets.push({
        wicket: innings.wickets, runs: innings.runs, overs: oversText(innings.legalBalls), batter: out.name,
    });
    innings.partnership = { runs: 0, balls: 0 };

    if (innings.wickets < MAX_WICKETS) {
        const next = state.teams[innings.battingTeam].players[innings.batting.length];
        innings.batting.push(newBatter(next));
        const newIndex = innings.batting.length - 1;
        const survivor = innings.batting.indexOf(out === striker ? nonStriker : striker);
        innings.striker = end === "striker" ? newIndex : survivor;
        innings.nonStriker = end === "striker" ? survivor : newIndex;
    }
    return { kind, player: { id: out.id, name: out.name }, fielder: fielderName, byBowler, howOut: out.howOut };
}

function inningsEndReason(innings) {
    if (innings.target && innings.runs >= innings.target) return "target reached";
    if (innings.wickets === MAX_WICKETS) return "all out";
    if (innings.legalBalls === BALLS_PER_INNINGS) return "overs complete";
    return null;
}

function resultOf(state) {
    const [first, second] = state.innings;
    const chasing = state.teams[second.battingTeam];
    const defending = state.teams[first.battingTeam];
    if (second.runs > first.runs) {
        const wickets = MAX_WICKETS - second.wickets;
        return { winner: chasing.id, text: `${chasing.name} won by ${plural(wickets, "wicket")}` };
    }
    if (second.runs === first.runs) return { winner: null, text: "Match tied" };
    return { winner: defending.id, text: `${defending.name} won by ${plural(first.runs - second.runs, "run")}` };
}


function startMatch(state, setup) {
    if (!setup) throw new Error("The first ball of a match needs outcome.setup (toss and pitch)");
    state.cycle += 1;
    state.status = "live";
    state.previousResult = state.result;
    state.result = null;
    state.pitch = setup.pitch;
    if (setup.teams) state.teams = setup.teams;
    state.toss = { winner: state.teams[setup.tossWinner].id, decision: setup.decision };
    state.innings = [newInnings(state, battingFirst(setup), null)];
}

function newInnings(state, battingTeam, target) {
    const [one, two] = state.teams[battingTeam].players;
    return {
        battingTeam,
        bowlingTeam: 1 - battingTeam,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        target,
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
        batting: [newBatter(one), newBatter(two)],
        bowling: [],
        striker: 0,
        nonStriker: 1,
        bowler: null,
        bowlerFigures: null,
        lastBowlerId: null,
        freeHit: false,
        over: newOver(),
        overs: [],
        partnership: { runs: 0, balls: 0 },
        fallOfWickets: [],
        endReason: null,
    };
}

const newOver = () => ({ deliveries: 0, runs: 0, bowlerRuns: 0, wickets: 0 });
const newBatter = ({ id, name }) => ({ id, name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: "not out" });

function startOver(state, innings, bowlerIndex) {
    const { id, name } = state.teams[innings.bowlingTeam].players[bowlerIndex];
    innings.bowler = bowlerIndex;
    innings.bowlerFigures = innings.bowling.findIndex((b) => b.id === id);
    if (innings.bowlerFigures === -1) {
        innings.bowling.push({ id, name, legalBalls: 0, maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 });
        innings.bowlerFigures = innings.bowling.length - 1;
    }
}

function endOver(innings, bowler, over, state, complete) {
    const { runs, wickets, bowlerRuns } = innings.over;
    if (complete && bowlerRuns === 0) bowler.maidens += 1;
    const summary = { cycle: state.cycle, innings: state.innings.length, over, runs, wickets, bucket: bucketFor(runs), complete, bowler: bowler.name };
    innings.overs.push(summary);
    innings.over = newOver();
    innings.lastBowlerId = bowler.id;
    innings.bowler = null;
    innings.bowlerFigures = null;
    swapEnds(innings);
    return summary;
}

function swapEnds(innings) {
    [innings.striker, innings.nonStriker] = [innings.nonStriker, innings.striker];
}


export function getOpenOver(state) {
    const nextMatch = { cycle: state.cycle + 1, innings: 1, over: 1 };
    if (state.status !== "live") return nextMatch;
    const innings = state.innings.at(-1);
    const started = innings.over.deliveries > 0 ? 1 : 0;
    const over = Math.floor(innings.legalBalls / 6) + 1 + started;
    if (over <= OVERS) return { cycle: state.cycle, innings: state.innings.length, over };
    return state.innings.length === 1 ? { cycle: state.cycle, innings: 2, over: 1 } : nextMatch;
}


export function scoreOf(innings) {
    const { runs, wickets, legalBalls, target } = innings;
    const score = { runs, wickets, legalBalls, overs: oversText(legalBalls), runRate: runRate(runs, legalBalls), target };
    if (target) {
        score.runsNeeded = Math.max(0, target - runs);
        score.ballsLeft = BALLS_PER_INNINGS - legalBalls;
        score.requiredRunRate = runRate(score.runsNeeded, score.ballsLeft);
    }
    return score;
}

function labelFor(o, total) {
    let label;
    if (o.type === "wide") label = total === 1 ? "wd" : `${total}wd`;
    else if (o.type === "noBall") label = o.bat ? `nb+${o.bat}` : "nb";
    else if (o.byes) label = `${o.byes}b`;
    else if (o.legByes) label = `${o.legByes}lb`;
    else label = String(o.bat);
    if (!o.wicket) return label;
    return label === "0" ? "W" : `${label}+W`;
}

function howOut(kind, bowler, fielder) {
    switch (kind) {
        case "caught": return `c ${fielder} b ${bowler}`;
        case "caught and bowled": return `c & b ${bowler}`;
        case "bowled": return `b ${bowler}`;
        case "lbw": return `lbw b ${bowler}`;
        case "stumped": return `st ${fielder} b ${bowler}`;
        case "hit wicket": return `hit wicket b ${bowler}`;
        default: return `run out (${fielder})`;
    }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;


function describe({ striker, bowler, delivery, freeHit, runs, extras, boundary, wicket }) {
    const parts = [];
    if (delivery === "wide") parts.push(extras.wides === 1 ? "wide" : `wide, ${extras.wides} runs in all`);
    if (delivery === "noBall") parts.push("no-ball, free hit next");
    if (extras.byes) parts.push(plural(extras.byes, "bye"));
    if (extras.legByes) parts.push(plural(extras.legByes, "leg bye"));
    if (runs.bat) parts.push(boundary ? (runs.bat === 6 ? "SIX" : "FOUR") : plural(runs.bat, "run"));
    if (wicket) parts.push(`OUT! ${wicket.player.name} ${wicket.howOut}`);
    if (parts.length === 0) parts.push("no run");
    return `${bowler.name} to ${striker.name}: ${freeHit ? "free hit, " : ""}${parts.join(", ")}`;
}
