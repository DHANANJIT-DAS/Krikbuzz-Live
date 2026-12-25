import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { selectMatchEntry } from "@/features/match/matchSlice";
import { selectPredictions } from "@/features/prediction/predictionSlice";
import { fetchLeaderboard } from "@/features/prediction/predictionThunks";
import styles from "./Leaderboard.module.css";

// The top 50 of this match. Only fans with at least one finished prediction are in it.
// It loads once, and then the socket brings a new one at the end of every over.
export default function Leaderboard({ matchId }) {
    const dispatch = useDispatch();
    const user = useSelector(selectCurrentUser);
    const entry = useSelector((state) => selectMatchEntry(state, matchId));
    const { picks, board } = useSelector((state) => selectPredictions(state, matchId));

    const isLive = entry?.connection === "live";
    const cycle = entry?.matchScore?.cycle;

    // When the page opens, after a lost connection, and when a new match starts.
    useEffect(() => {
        if (isLive) dispatch(fetchLeaderboard(matchId));
    }, [dispatch, matchId, isLive, cycle]);

    const rows = board?.cycle === cycle ? board?.rows ?? [] : []; // empty at the start of a new match
    const isMe = (row) => Boolean(user) && row.userId === user._id;
    const finished = Object.values(picks).filter((pick) => pick.cycle === cycle && pick.points !== null);
    const myPoints = finished.reduce((sum, pick) => sum + pick.points, 0);

    return (
        <section id="board" tabIndex={-1} aria-labelledby="board-title" className={styles.panel} data-show="board">
            <div className={styles.head}>
                <h2 id="board-title" className={styles.title}>Leaderboard</h2>
                {rows.length > 0 && <p className={styles.badge}>Updated after over {board.over}</p>}
            </div>

            {rows.length === 0 ? (
                <p className={styles.muted}>No points yet. Lock a prediction, and you will be here when the over ends.</p>
            ) : (
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col">Rank</th>
                            <th scope="col">Fan</th>
                            <th scope="col">Over {board.over}</th>
                            <th scope="col" className={styles.wide}>Right</th>
                            <th scope="col" className={styles.number}>Points</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.userId} className={isMe(row) ? styles.me : undefined}>
                                <td>#{row.rank}</td>
                                <th scope="row">{row.name}{isMe(row) && " (you)"}</th>
                                <td>{row.last.innings === board.innings && row.last.over === board.over ? `+${row.last.points}` : "–"}</td>
                                <td className={styles.wide}>{row.right} of {row.picks}</td>
                                <td className={styles.number}>{row.points}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {finished.length > 0 && rows.length > 0 && !rows.some(isMe) && (
                <p className={styles.muted}>You have {myPoints} points. The top {rows.length} fans are shown.</p>
            )}
        </section>
    );
}
