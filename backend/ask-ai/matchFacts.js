const INNINGS = ["first innings", "second innings"];
const BOARD_SIZE = 50; // the limit in Prediction.leaderboard()
const count = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const overs = (balls) => `${Math.floor(balls / 6)}.${balls % 6}`;
const per = (runs, balls, size) => (balls ? ((runs / balls) * size).toFixed(2) : "0.00");
const nameOf = (team) => `${team.name} (${team.id})`;
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

// board: { rows, userId, rounds } = the prediction leaderboard, the fan who asks, and the best fans of
// the last finished rounds.
export function factsOf(state, lastBalls = [], board = null) {
    const facts = [];
    const add = (key, text) => facts.push({ key, text });
    const { teams, innings, toss, result } = state;

    add("match", `This is a T20 match between ${nameOf(teams[0])} and ${nameOf(teams[1])}.`);
    add("result", result ? `The match is finished: ${result.text}.` : "The match is still live, so there is no result yet.");
    if (toss) add("toss", `${nameOf(teams.find((team) => team.id === toss.winner))} won the toss and chose to ${toss.decision}.`);
    for (const team of teams) add("players", `The ${innings?.length ? "playing XI" : "squad"} of ${nameOf(team)}: ${list(team.players.map((player) => player.name))}.`);

    if (board) addLeaderboard(board, add);
    if (board?.rounds && state.matchId === "demo") addRounds(state.cycle, board.rounds, add); // only the demo has rounds

    if (!innings?.length) {
        add("score", "The first ball is not bowled yet.");
        return facts;
    }

    // All batters and bowlers of the match, with their team.
    const batters = innings.flatMap((inn, i) => inn.batting.map((b) => ({ ...b, team: teams[inn.battingTeam], when: INNINGS[i] })));
    const bowlers = innings.flatMap((inn, i) => inn.bowling.map((b) => ({ ...b, team: teams[inn.bowlingTeam], when: INNINGS[i] })));

    addCurrentInnings(state, add);
    addBest(batters, bowlers, add);

    innings.forEach((inn, i) => addInnings(inn, teams, INNINGS[i], add));

    for (const b of batters) {
        const status = b.out ? `He is out: ${b.howOut}.` : "He is not out.";
        add("batter", `${b.name} (${b.team.id}) batted in the ${b.when}: ${count(b.runs, "run")} from ${count(b.balls, "ball")}, `
            + `${count(b.fours, "four")}, ${count(b.sixes, "six", "sixes")}, strike rate ${per(b.runs, b.balls, 100)}. ${status}`);
    }
    for (const b of bowlers) {
        add("bowler", `${b.name} (${b.team.id}) bowled in the ${b.when}: ${count(b.wickets, "wicket")} for ${count(b.runs, "run")} in ${overs(b.legalBalls)} overs, `
            + `economy ${per(b.runs, b.legalBalls, 6)}, ${count(b.maidens, "maiden")}, ${count(b.wides, "wide")}, ${count(b.noBalls, "no-ball")}.`);
    }

    // lastBalls: the newest first. The database can already have one ball more than the saved state.
    const balls = lastBalls.filter((ball) => ball.cycle === state.cycle && ball.seq <= state.seq);
    balls.forEach((ball, i) => add(i ? "ball" : "lastBall", `${i ? "An earlier ball" : "The last ball"} (over ${ball.over}, ball ${ball.ball}): ${ball.text}.`));
    return facts;
}

// The leaderboard is about the fans who predict the runs of the next over, not about the players.
function addLeaderboard({ rows, userId }, add) {
    add("pointRules", "How fans get prediction points for an over: 10 points for the right runs bucket, 3 points for the bucket next to it, 0 points for any other.");
    const isFull = rows.length >= BOARD_SIZE;
    if (!rows.length) add("boardTop", "Nobody is on the prediction leaderboard yet.");
    else add("boardSize", isFull ? `The prediction leaderboard shows only the best ${BOARD_SIZE} fans.` : `Number of fans on the prediction leaderboard: ${rows.length}.`);

    const result = ({ points, right, picks }) => `with ${count(points, "point")}. Right predictions: ${right} of ${picks}.`;
    for (const row of rows) {
        const shared = rows.filter(({ rank }) => rank === row.rank).length > 1 ? " (a shared place)" : "";
        if (row.rank === 1) add("boardTop", `The fan ${row.name} is at the top of the prediction leaderboard, at number 1${shared}, ${result(row)}`);
        else add("boardRow", `The fan ${row.name} is at number ${row.rank}${shared} of the prediction leaderboard, ${result(row)}`);
    }

    // "What is my rank?"
    const me = rows.find((row) => row.userId === String(userId));
    if (me) add("me", `You (${me.name}) are at number ${me.rank} of the prediction leaderboard, ${result(me)}`);
    else if (isFull) add("me", `You are not among the best ${BOARD_SIZE} fans of the prediction leaderboard.`);
    else add("me", "You are not on the prediction leaderboard yet. You get a place when an over that you predicted has ended.");
}

// "Who was at the top in the last 3 rounds?"
function addRounds(cycle, rounds, add) {
    add("round", `This match is round ${cycle}. One round is one full match, and every round has its own prediction leaderboard.`);
    if (!rounds.length) add("pastRound", "This is the first round, so there is no finished round yet.");
    rounds.forEach((round, i) => {
        const when = `In round ${round.cycle}${round.teams ? ` (${round.teams})` : ""}${i === 0 ? ", the last finished round" : ""}`;
        if (!round.top.length) return add("pastRound", `${when}, nobody was on the prediction leaderboard.`);
        const shared = round.top.length > 1;
        add("pastRound", `${when}, the ${shared ? "fans" : "fan"} ${list(round.top.map((row) => row.name))} ${shared ? "were" : "was"} at the top of the prediction leaderboard, with ${count(round.top[0].points, "point")}${shared ? " each" : ""}.`);
    });
}

// The score now, the chase, the batters in the middle and the bowler.
function addCurrentInnings({ teams, innings, result }, add) {
    const inn = innings.at(-1);
    const batting = teams[inn.battingTeam];
    const { runs, wickets, legalBalls, target } = inn;

    add("score", `${nameOf(batting)} ${result ? "finished with" : `are batting now, in the ${INNINGS[innings.length - 1]}, and have`} ${runs}/${wickets}: ${count(runs, "run")} and ${count(wickets, "wicket")} in ${overs(legalBalls)} overs. `
        + `The run rate is ${per(runs, legalBalls, 6)}.`);
    if (result) return;

    if (target) {
        const needed = Math.max(0, target - runs);
        const ballsLeft = 120 - legalBalls;
        add("chase", `${nameOf(batting)} need ${count(needed, "run")} from ${count(ballsLeft, "ball")} to win. The target is ${target}. The required run rate is ${per(needed, ballsLeft, 6)}.`);
    } else {
        add("chase", `This is the first innings, so there is no target yet.`);
    }

    for (const index of [inn.striker, inn.nonStriker]) {
        const batter = inn.batting[index];
        if (batter && !batter.out) add("atCrease", `${batter.name} is batting now${index === inn.striker ? " and is on strike" : ""}.`);
    }
    const bowler = inn.bowling[inn.bowlerFigures];
    if (bowler) add("bowlingNow", `${bowler.name} is bowling now.`);
    add("partnership", `The partnership now is ${count(inn.partnership.runs, "run")} from ${count(inn.partnership.balls, "ball")}.`);
    if (inn.over.deliveries) add("thisOver", `In the over that is being bowled now: ${count(inn.over.runs, "run")} and ${count(inn.over.wickets, "wicket")} so far.`);

    const batted = new Set(inn.batting.map((batter) => batter.id));
    const waiting = batting.players.filter((player) => !batted.has(player.id)).map((player) => player.name);
    if (waiting.length) add("yetToBat", `Still to bat for ${nameOf(batting)}: ${list(waiting)}.`);
}

// "Who is the best at ...?" Players with the same numbers share the place.
function addBest(batters, bowlers, add) {
    const best = (key, players, compare, sentence) => {
        const sorted = [...players].sort(compare);
        const top = sorted.filter((player) => compare(sorted[0], player) === 0);
        if (top.length) add(key, sentence(list(top.map((player) => `${player.name} (${player.team.id})`)), top[0], top.length > 1));
    };
    const is = (shared) => (shared ? "share the place of" : "is");
    const strikeRate = (b) => b.runs / b.balls;
    const economy = (b) => b.runs / b.legalBalls;

    best("topScorer", batters.filter((b) => b.runs), (a, b) => b.runs - a.runs,
        (who, b, shared) => `${who} ${is(shared)} the top scorer of this match, with ${count(b.runs, "run")}${shared ? "" : ` from ${count(b.balls, "ball")}`}.`);
    best("bestBowler", bowlers.filter((b) => b.wickets), (a, b) => b.wickets - a.wickets || a.runs - b.runs,
        (who, b, shared) => `${who} ${is(shared)} the best bowler of this match, with the most wickets: ${count(b.wickets, "wicket")} for ${count(b.runs, "run")}.`);
    best("mostSixes", batters.filter((b) => b.sixes), (a, b) => b.sixes - a.sixes, (who, b) => `The most sixes in this match: ${who}, ${count(b.sixes, "six", "sixes")}.`);
    best("mostFours", batters.filter((b) => b.fours), (a, b) => b.fours - a.fours, (who, b) => `The most fours in this match: ${who}, ${count(b.fours, "four")}.`);
    best("bestStrikeRate", batters.filter((b) => b.balls >= 10), (a, b) => strikeRate(b) - strikeRate(a),
        (who, b) => `The highest strike rate (at least 10 balls): ${who}, ${per(b.runs, b.balls, 100)}.`);
    best("bestEconomy", bowlers.filter((b) => b.legalBalls >= 12), (a, b) => economy(a) - economy(b),
        (who, b) => `The best economy (at least 2 overs): ${who}, ${per(b.runs, b.legalBalls, 6)}.`);

    for (const when of INNINGS) {
        best("topScorerOfInnings", batters.filter((b) => b.when === when && b.runs), (a, b) => b.runs - a.runs, (who, b) => `The top scorer of the ${when}: ${who}, ${count(b.runs, "run")}.`);
        best("bestBowlerOfInnings", bowlers.filter((b) => b.when === when && b.wickets), (a, b) => b.wickets - a.wickets || a.runs - b.runs, (who, b) => `The best bowler of the ${when}: ${who}, ${count(b.wickets, "wicket")} for ${count(b.runs, "run")}.`);
    }
}

// The totals, the wickets and the overs of one innings.
function addInnings(inn, teams, when, add) {
    const team = nameOf(teams[inn.battingTeam]);
    const { wides, noBalls, byes, legByes } = inn.extras;
    const sum = (field) => inn.batting.reduce((total, batter) => total + batter[field], 0);

    add("innings", `In the ${when}, ${team} ${inn.endReason ? "made" : "have"} ${inn.runs}/${inn.wickets} in ${overs(inn.legalBalls)} overs, with ${count(sum("fours"), "four")} and ${count(sum("sixes"), "six", "sixes")}.`);
    add("extras", `Extras for ${team}: ${wides + noBalls + byes + legByes} in all (${count(wides, "wide")}, ${count(noBalls, "no-ball")}, ${count(byes, "bye")}, ${count(legByes, "leg bye")}).`);

    const powerplay = inn.overs.filter((over) => over.over <= 6 && over.complete);
    if (powerplay.length === 6) {
        add("powerplay", `In the powerplay (overs 1 to 6), ${team} made ${count(powerplay.reduce((n, o) => n + o.runs, 0), "run")} and lost ${count(powerplay.reduce((n, o) => n + o.wickets, 0), "wicket")}.`);
    }
    for (const fall of inn.fallOfWickets) add("fallOfWicket", `Wicket ${fall.wicket} of ${team}: ${fall.batter}, at ${count(fall.runs, "run")}, after ${fall.overs} overs.`);

    const big = Math.max(...inn.overs.map((over) => over.runs));
    if (inn.overs.length) add("biggestOver", `The most runs in one over of the ${when}: ${count(big, "run")}, in over ${list(inn.overs.filter((o) => o.runs === big).map((o) => String(o.over)))}.`);
    inn.overs.forEach((over, i) => {
        const isLast = !inn.endReason && i === inn.overs.length - 1;
        add(isLast ? "lastOver" : "over", `Over ${over.over} of the ${when}${isLast ? " (the last finished over)" : ""}: ${count(over.runs, "run")} and ${count(over.wickets, "wicket")}, bowled by ${over.bowler}.`);
    });
}
