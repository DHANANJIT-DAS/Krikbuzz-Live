const lastName = (name) => name.split(" ").at(-1);

export const oversOf = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
export const strikeRate = ({ runs, balls }) => (balls ? ((runs / balls) * 100).toFixed(1) : "0.0");
export const ordinal = (n) => (n === 1 ? "1st" : "2nd");
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "Boult to Dhoni". When both have the same last name it uses the full names, so it never says "Rana to Rana".
export function whoToWhom({ bowler, striker }) {
    const same = lastName(bowler.name) === lastName(striker.name);
    return same ? `${bowler.name} to ${striker.name}` : `${lastName(bowler.name)} to ${lastName(striker.name)}`;
}

// "Boult to Dhoni, FOUR!" from the plain facts of a ball.
export function headline(ball) {
    const { runs, delivery, boundary, wicket } = ball;
    let what = runs.total === 0 ? "no run" : plural(runs.total, "run");
    if (delivery === "wide") what = runs.total === 1 ? "wide" : `wide, ${plural(runs.total, "run")}`;
    if (delivery === "noBall") what = `no-ball, ${plural(runs.total, "run")}`;
    if (boundary && runs.bat === 4) what = delivery === "noBall" ? "no-ball, FOUR" : "FOUR";
    if (boundary && runs.bat === 6) what = delivery === "noBall" ? "no-ball, SIX" : "SIX";
    if (wicket) what = "OUT";
    const loud = wicket || boundary;
    return `${whoToWhom(ball)}, ${what}${loud ? "!" : "."}`;
}

export function ballTone(ball) {
    if (ball.wicket) return "ballWicket";
    if (ball.boundary && ball.runs.bat === 6) return "ballSix";
    if (ball.boundary && ball.runs.bat === 4) return "ballFour";
    if (ball.delivery !== "legal") return "ballExtra";
    return ball.runs.total === 0 ? "ballDot" : null;
}
