import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useParams } from "react-router-dom";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { selectMatchEntry } from "@/features/match/matchSlice";
import { fetchMatch } from "@/features/match/matchThunks";
import { selectPredictions } from "@/features/prediction/predictionSlice.js";
import useSocketHook from "@/hooks/socket.hooks.js";

import AskMatch from "@/components/dashboard/AskMatch/AskMatch.jsx";
import CommentaryPanel from "@/components/dashboard/CommentaryPanel/CommentaryPanel.jsx";
import FanRoom from "@/components/dashboard/FanRoom/FanRoom.jsx";
import Header from "@/components/dashboard/Header/Header.jsx";
import Leaderboard from "@/components/dashboard/Leaderboard/Leaderboard.jsx";
import { LoadFailed, Loading, MatchNotFound } from "@/components/dashboard/MatchStatus/MatchStatus.jsx";
import PredictPanel from "@/components/dashboard/PredictPanel/PredictPanel.jsx";
import Rail from "@/components/dashboard/Rail/Rail.jsx";
import ScorePanel from "@/components/dashboard/ScorePanel/ScorePanel.jsx";
import styles from "./Dashboard.module.css";

const SHORT_SCREEN = "(max-width: 760px)"; // the same width as in the CSS


export default function Dashboard() {
    const { matchId = "demo" } = useParams();
    const dispatch = useDispatch();
    const entry = useSelector((state) => selectMatchEntry(state, matchId));
    const user = useSelector(selectCurrentUser);
    const userId = user?._id ?? user?.id ?? null;
    const matchScore = entry?.matchScore ?? null;
    const { picks, board } = useSelector((state) => selectPredictions(state, matchId));
    useSocketHook(matchId, entry?.status === "ready");

    useEffect(() => {
        dispatch(fetchMatch(matchId));
    }, [dispatch, matchId]);

    
    const [section, setSection] = useState("live");

    useEffect(() => {
        document.title = matchScore
            ? `${matchScore.batting.id} ${matchScore.score.runs}/${matchScore.score.wickets} (${matchScore.score.overs}) | Krikbuzz Live`
            : "Krikbuzz Live";
    }, [matchScore]);


    useEffect(() => {
        function onScroll() {
            if (window.scrollY < 8 && !window.matchMedia(SHORT_SCREEN).matches) setSection("live");
        }
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    if (entry?.status === "notFound") return <MatchNotFound />;
    if (entry?.status === "failed") return <LoadFailed onRetry={() => dispatch(fetchMatch(matchId))} />;
    if (!matchScore) return <Loading />;

    const rows = board?.cycle === matchScore.cycle ? board.rows : []; // [] at the start of a new match
    const myPicks = Object.values(picks).filter((pick) => pick.cycle === matchScore.cycle);
    const you = {
        rank: rows.find((row) => row.userId === userId)?.rank ?? null, // null: not in the top 50
        points: myPicks.reduce((sum, pick) => sum + (pick.points ?? 0), 0),
        hasPlayed: myPicks.some((pick) => pick.points !== null),
    };

    function goTo(id) {
        setSection(id);
        if (window.matchMedia(SHORT_SCREEN).matches) {
            window.scrollTo({ top: 0, behavior: "instant" });
            return;
        }
        const panel = document.getElementById(id);
        if (id === "live") window.scrollTo({ top: 0 });
        else panel?.scrollIntoView();
        panel?.focus({ preventScroll: true });
    }

    return (
        <div className={styles.page} data-section={section}>
            <a className={styles.skip} href="#main">Skip to the match</a>

            <Rail section={section} onNavigate={goTo} rank={you.rank} user={user} />

            <Header matchScore={matchScore} fansCount={entry.fansCount} connection={entry.connection} user={user} you={you} />

            <main id="main" tabIndex={-1} className={styles.main}>
                <div className={styles.left}>
                    <ScorePanel matchScore={matchScore} balls={entry.balls} />
                    <CommentaryPanel balls={entry.balls} />
                    <PredictPanel matchId={matchId} />
                    <Leaderboard matchId={matchId} />
                </div>
                <div className={styles.right}>
                    <FanRoom matchId={matchId} user={user} fansCount={entry.fansCount} connection={entry.connection} />
                    <AskMatch matchId={matchId} isOpen={section === "ask"} />
                </div>
            </main>
        </div>
    );
}
