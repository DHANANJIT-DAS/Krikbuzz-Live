import { Link } from "react-router-dom";
import Logo from "@/components/Logo.jsx";
import AccountMenu from "../AccountMenu/AccountMenu.jsx";
import { ordinal } from "../shared/format.js";
import styles, { cx } from "../shared/styles.js";

export default function Header({ matchScore, fansCount, connection, user, you }) {
    const { batting, bowling, score, status } = matchScore;
    const finished = status === "completed";
    const situation = score.target
        ? `Need ${score.runsNeeded} off ${score.ballsLeft}`
        : `${matchScore.toss.winner} chose to ${matchScore.toss.decision}`;

    return (
        <header className={styles.header}>
            <div className={styles.headerTitle}>
                <Link to="/" className={cx("logo", "phoneOnly")} aria-label="Krikbuzz Live, home"><Logo size={40} /></Link>
                <ConnectionBadge connection={connection} finished={finished} />
                <h1 className={styles.title}>
                    {batting.id} vs {bowling.id}
                    <span className={styles.titleExtra}> · T20 · Simulated match</span>
                </h1>
                <p className={cx("phoneScore", "phoneOnly")}>
                    {score.runs}/{score.wickets} <span>{score.overs}</span>
                </p>
                <div className={styles.phoneOnly}><AccountMenu user={user} /></div>
            </div>

            <p className={styles.situation}>
                {finished ? matchScore.result.text : `${ordinal(matchScore.innings)} innings · ${situation}`}
            </p>

            <dl className={styles.headerStats}>
                <div><dt>Watching</dt><dd>{fansCount == null ? "–" : fansCount.toLocaleString("en-IN")}</dd></div>
                {you.hasPlayed && <div><dt>Points</dt><dd className={styles.amber}>{you.points}</dd></div>}
            </dl>
        </header>
    );
}

// A finished match gets no new balls, so the connection does not matter there.
function ConnectionBadge({ connection, finished }) {
    const offline = connection === "reconnecting" && !finished;
    const text = finished ? "Finished" : offline ? "Reconnecting…" : "Live";
    return <span role="status" className={cx("live", offline && "offline", finished && "finished")}>{text}</span>;
}
