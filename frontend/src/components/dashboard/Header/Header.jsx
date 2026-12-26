import { Link } from "react-router-dom";
import Logo from "@/components/Logo.jsx";
import AccountMenu from "../AccountMenu/AccountMenu.jsx";
import { ordinal } from "../shared/format.js";
import { cx } from "../shared/cx.js";
import shared from "../shared/shared.module.css";
import styles from "./Header.module.css";

export default function Header({ matchScore, fansCount, connection, user, you }) {
    const { batting, bowling, score, status } = matchScore;
    const finished = status === "completed";
    const situation = score.target
        ? `Need ${score.runsNeeded} off ${score.ballsLeft}`
        : `${matchScore.toss.winner} chose to ${matchScore.toss.decision}`;

    return (
        <header className={styles.header}>
            <div className={styles.headerTitle}>
                <Link to="/" className={cx(shared.logo, shared.phoneOnly)} aria-label="Krikbuzz Live, home"><Logo size={40} /></Link>
                <ConnectionBadge connection={connection} finished={finished} />
                <h1 className={styles.title}>
                    {batting.id} vs {bowling.id}
                    <span className={styles.titleExtra}> · T20 · Simulated match</span>
                </h1>
                <p className={cx(styles.phoneScore, shared.phoneOnly)}>
                    {score.runs}/{score.wickets} <span>{score.overs}</span>
                </p>
                <div className={shared.phoneOnly}><AccountMenu user={user} /></div>
            </div>

            <p className={styles.situation}>
                {finished ? matchScore.result.text : `${ordinal(matchScore.innings)} innings · ${situation}`}
            </p>

            <dl className={styles.headerStats}>
                <div><dt>Watching</dt><dd>{fansCount == null ? "–" : fansCount.toLocaleString("en-IN")}</dd></div>
                {you.hasPlayed && <div><dt>Points</dt><dd className={shared.amber}>{you.points}</dd></div>}
            </dl>
        </header>
    );
}

// A finished match gets no new balls, so the connection does not matter there.
function ConnectionBadge({ connection, finished }) {
    const offline = connection === "reconnecting" && !finished;
    const text = finished ? "Finished" : offline ? "Reconnecting…" : "Live";
    return <span role="status" className={cx(styles.live, offline && styles.offline, finished && styles.finished)}>{text}</span>;
}
