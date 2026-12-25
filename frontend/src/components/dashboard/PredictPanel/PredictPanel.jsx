import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { selectMatchEntry } from "@/features/match/matchSlice.js";
import { overKey, selectPredictions } from "@/features/prediction/predictionSlice";
import { fetchMyPredictions, submitPrediction } from "@/features/prediction/predictionThunks";
import styles from "./PredictPanel.module.css";

const BUCKETS = [
    { id: "0-5", label: "0–5" },
    { id: "6-10", label: "6–10" },
    { id: "11+", label: "11+" },
];
const POINTS = [10, 3, 0]; // the right bucket, the one next to it, two away
const labelOf = (id) => BUCKETS.find((bucket) => bucket.id === id)?.label ?? id;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// The fan picks how many runs the next over will have. After "Lock prediction" nothing can be
// changed. The server makes the real decision: this panel only shows it.
export default function PredictPanel({ matchId }) {

    const dispatch = useDispatch();
    const location = useLocation();
    const user = useSelector(selectCurrentUser);
    const entry = useSelector((state) => selectMatchEntry(state, matchId));
    const { picks } = useSelector((state) => selectPredictions(state, matchId));

    const [chosen, setChosen] = useState(null); // { over: overKey, bucket }
    const [saving, setSaving] = useState(false);
    const [problem, setProblem] = useState(null); // { over: overKey, message }

    const match = entry?.matchScore;
    const userId = user?._id ?? null;
    const isLive = entry?.connection === "live";
    const cycle = match?.cycle;

    // Get the fan's own predictions when the page opens, after a lost connection and in a new match.
    // So a locked prediction is still locked after a refresh, and on his other devices.
    useEffect(() => {
        if (isLive && userId) dispatch(fetchMyPredictions(matchId));
    }, [dispatch, matchId, isLive, userId, cycle]);

    if (!match) return null;

    const { openOver } = match; // the next over that has not started
    const openKey = overKey(openOver);
    const locked = picks[openKey]?.bucket ?? null;
    const selected = locked ?? (chosen?.over === openKey ? chosen.bucket : null); // a choice is only for its own over
    const selectedIndex = BUCKETS.findIndex((bucket) => bucket.id === selected);
    const noMoreOvers = openOver.cycle !== match.cycle && match.id !== "demo"; // only the demo starts again

    const lockIn = async (event) => {
        event.preventDefault();
        if (saving || locked || !selected) return;
        setSaving(true);
        setProblem(null);
        try {
            await dispatch(submitPrediction({ matchId, innings: openOver.innings, over: openOver.over, bucket: selected })).unwrap();
        } catch (message) {
            setProblem({ over: openKey, message });
            dispatch(fetchMyPredictions(matchId)); // maybe he already locked it on another device
        }
        setSaving(false);
    };

    return (
        <section id="predict" tabIndex={-1} aria-labelledby="predict-title" className={styles.panel} data-show="predict">
            <div className={styles.head}>
                <h2 id="predict-title" className={styles.title}>
                    {noMoreOvers ? "Predictions" : `Predict over ${openOver.over}`}
                </h2>
                <p className={styles.badge}>{noMoreOvers ? "All overs are done" : locksIn(match)}</p>
            </div>

            {!noMoreOvers && (
                <form onSubmit={lockIn}>
                    <fieldset className={styles.buckets} disabled={Boolean(locked) || saving}>
                        <legend className={styles.legend}>How many runs will over {openOver.over} have?</legend>
                        {BUCKETS.map(({ id, label }, index) => {
                            const points = selected ? POINTS[Math.abs(index - selectedIndex)] : null;
                            return (
                                <label key={id} className={`${styles.bucket} ${id === selected ? styles.bucketOn : ""}`}>
                                    <input
                                        type="radio"
                                        name="bucket"
                                        value={id}
                                        checked={id === selected}
                                        onChange={() => setChosen({ over: openKey, bucket: id })}
                                    />
                                    <strong>{label} runs</strong>
                                    <span>{points === null ? "Pick" : points ? `+${points} pts` : "0 pts"}</span>
                                </label>
                            );
                        })}
                    </fieldset>

                    <div className={styles.action}>
                        <p role="status" className={locked ? styles.good : styles.muted}>
                            {locked
                                ? `Locked: ${labelOf(locked)} runs. Good luck!`
                                : "10 points for the right bucket, 3 for the one next to it."}
                        </p>
                        {user ? (
                            <button type="submit" className={styles.button} disabled={!selected || Boolean(locked) || saving}>
                                {locked ? "Locked" : saving ? "Saving…" : "Lock prediction"}
                            </button>
                        ) : (
                            <Link to="/login" state={{ from: location }} className={styles.button}>Sign in to predict</Link>
                        )}
                    </div>
                    <p role="alert" className={styles.problem}>{problem?.over === openKey ? problem.message : null}</p>
                </form>
            )}

            <MyResults picks={picks} latestBall={entry.balls?.[0]} />
        </section>
    );
}

function locksIn({ openOver, cycle }) {
    if (openOver.cycle !== cycle) return "Next match";
    if (openOver.ballsLeft === null) return "Next innings";
    if (openOver.ballsLeft === 0) return "Locks on the next ball";
    return `Locks in ${plural(openOver.ballsLeft, "ball")}`;
}

// The prediction for the over that is being bowled now, and the result of the last one.
function MyResults({ picks, latestBall }) {
    const now = latestBall ? picks[overKey(latestBall)] : null;
    const last = Object.values(picks)
        .filter((pick) => pick.points !== null)
        .sort((a, b) => a.cycle - b.cycle || a.innings - b.innings || a.over - b.over)
        .at(-1);
    const waiting = now && now.points === null;
    if (!waiting && !last) return null;

    return (
        <ul className={styles.results} aria-live="polite">
            {waiting && <li>Over {now.over} is being bowled. You picked {labelOf(now.bucket)} runs.</li>}
            {last && (
                <li>
                    Over {last.over} had {plural(last.runs, "run")}. You picked {labelOf(last.bucket)}:{" "}
                    <strong className={last.points ? styles.good : undefined}>{last.points ? `+${last.points}` : "0"} points</strong>
                </li>
            )}
        </ul>
    );
}
