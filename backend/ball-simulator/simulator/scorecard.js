import { getOpenOver, scoreOf } from "./rules.js";

export function scorecardOf(state) {
    const innings = state.innings.at(-1);
    const batting = state.teams[innings.battingTeam];
    const bowling = state.teams[innings.bowlingTeam];
    const first = state.innings[0];

    const batters = [innings.striker, innings.nonStriker]
        .sort((a, b) => a - b)
        .map((i) => ({ ...innings.batting[i], onStrike: i === innings.striker }))
        .filter((batter) => !batter.out);

 
    const bowler = innings.bowling[innings.bowlerFigures] ?? innings.bowling.find((b) => b.id === innings.lastBowlerId) ?? null;

    const open = getOpenOver(state);
    const sameInnings = open.cycle === state.cycle && open.innings === state.innings.length;

    return {
        id: state.matchId,
        seq: state.seq,
        cycle: state.cycle,
        status: state.status, 
        innings: state.innings.length,
        toss: state.toss,
        batting: { id: batting.id, name: batting.name },
        bowling: { id: bowling.id, name: bowling.name },
        score: scoreOf(innings),
        firstInnings: state.innings.length === 2 ? { runs: first.runs, wickets: first.wickets } : null,
        partnership: innings.partnership,
        batters,
        bowler,
        openOver: { ...open, ballsLeft: sameInnings ? (open.over - 1) * 6 - innings.legalBalls : null },
        result: state.result,
    };
}
