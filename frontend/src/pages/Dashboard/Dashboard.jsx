import { useEffect, useId, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { logOutUser } from "@/features/auth/authThunks";
import { selectChat } from "@/features/chat/chatSlice";
import { fetchChat, sendChatMessage } from "@/features/chat/chatThunks";
import { selectMatchEntry } from "@/features/match/matchSlice";
import { fetchMatch } from "@/features/match/matchThunks";
import useSocketHook from "@/hooks/socket.hooks.js";

import { selectPredictions } from "@/features/prediction/predictionSlice.js";

import AskMatch from "@/components/dashboard/AskMatch/AskMatch.jsx";
import Leaderboard from "@/components/dashboard/Leaderboard/Leaderboard.jsx";
import PredictPanel from "@/components/dashboard/PredictPanel/PredictPanel.jsx";
import Logo from "@/components/Logo.jsx";
import styles from "./Dashboard.module.css";


const cx = (...names) => names.map((name) => name && styles[name]).filter(Boolean).join(" ");

// ------------------------------------------------------------------ small helpers

const SHORT_SCREEN = "(max-width: 760px)"; // the same width as in the CSS
const lastName = (name) => name.split(" ").at(-1);
const oversOf = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
const strikeRate = ({ runs, balls }) => (balls ? ((runs / balls) * 100).toFixed(1) : "0.0");
const ordinal = (n) => (n === 1 ? "1st" : "2nd");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "Boult to Dhoni". When both have the same last name it uses the full names, so it never says "Rana to Rana".
function whoToWhom({ bowler, striker }) {
    const same = lastName(bowler.name) === lastName(striker.name);
    return same ? `${bowler.name} to ${striker.name}` : `${lastName(bowler.name)} to ${lastName(striker.name)}`;
}

// "Boult to Dhoni, FOUR!" from the plain facts of a ball.
function headline(ball) {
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

function ballTone(ball) {
    if (ball.wicket) return "ballWicket";
    if (ball.boundary && ball.runs.bat === 6) return "ballSix";
    if (ball.boundary && ball.runs.bat === 4) return "ballFour";
    if (ball.delivery !== "legal") return "ballExtra";
    return ball.runs.total === 0 ? "ballDot" : null;
}

function Icon({ name, size = 20 }) {
    return (
        <svg className={styles.icon} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            {ICONS[name]}
        </svg>
    );
}
const ICONS = {
    live: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8.5 16v-4M12 16V8M15.5 16v-6" /></>,
    predict: <path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z" />,
    board: <path d="M4 20v-8h5v8M9 20V5h6v15M15 20v-6h5v6zM3 20h18" />,
    chat: <><path d="M3.5 4.5h12v8.5H7l-3.5 3z" /><path d="M18.5 9h2v11l-3-2.5H9V16" /></>,
    ask: <><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M12 8V4.5M9 12.5h.01M15 12.5h.01M9.5 16h5M2.5 12v3M21.5 12v3" /></>,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
    send: <path d="M5 4.5 20 12 5 19.5l2.5-7.5zM7.5 12H20" />,
};

// ------------------------------------------------------------------ the page

// Phone: Live, Predict (with the leaderboard), Chat, Ask. Wide screen: Live, Predict, Board, Chat.
const SECTIONS = [
    { id: "live", label: "Live" },
    { id: "predict", label: "Predict" },
    { id: "board", label: "Board", only: "navWide" },
    { id: "chat", label: "Chat" },
    { id: "ask", label: "Ask", only: "navPhone" },
];

// 1. fetchMatch loads the scorecard and the latest balls over HTTP.
// 2. useSocketHook keeps them live, and fetches missed balls after a lost connection.
// 3. Both write to the Redux store, and this page only reads from it.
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

    // On a phone this is the open tab. On a wide screen it only marks the last link used.
    const [section, setSection] = useState("live");

    useEffect(() => {
        document.title = matchScore
            ? `${matchScore.batting.id} ${matchScore.score.runs}/${matchScore.score.wickets} (${matchScore.score.overs}) | Krikbuzz Live`
            : "Krikbuzz Live";
    }, [matchScore]);

    // Back at the top of a wide page, the first link is the right one to mark.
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

            <div className={styles.rail}>
                <Link to="/" className={styles.logo} aria-label="Krikbuzz Live, home"><Logo size={44} /></Link>
                <nav aria-label="Match sections" className={styles.nav}>
                    {SECTIONS.map(({ id, label, only }) => (
                        <button
                            key={id}
                            type="button"
                            title={label}
                            className={cx("navButton", section === id && "navOn", only)}
                            aria-current={section === id ? "true" : undefined}
                            onClick={() => goTo(id)}
                        >
                            <Icon name={id} />
                            <span className={styles.navLabel}>{label}</span>
                        </button>
                    ))}
                </nav>
                <div className={styles.railFoot}>
                    {you.rank && <span className={styles.railRank} title="Your rank">#{you.rank}</span>}
                    <AccountMenu user={user} />
                </div>
            </div>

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

function Loading() {
    return (
        <main className={cx("page", "notFound")} aria-busy="true">
            <p role="status">Loading the match…</p>
        </main>
    );
}

function LoadFailed({ onRetry }) {
    return (
        <main className={cx("page", "notFound")}>
            <h1 className={styles.notFoundTitle}>We could not load the match</h1>
            <p role="alert">Check your internet connection and try again.</p>
            <button type="button" className={styles.primaryButton} onClick={onRetry}>Try again</button>
        </main>
    );
}

function MatchNotFound() {
    return (
        <main className={cx("page", "notFound")}>
            <h1 className={styles.notFoundTitle}>Match not found</h1>
            <p>There is no match with this link. The demo match is always live.</p>
            <Link to="/match/demo" className={styles.primaryButton}>Open the demo match</Link>
        </main>
    );
}

// ------------------------------------------------------------------ top bar

function Header({ matchScore, fansCount, connection, user, you }) {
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

function AccountMenu({ user }) {
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    const button = useRef(null);
    const menuId = useId();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const initials = user?.name?.trim().slice(0, 2).toUpperCase() || "YO";

    // While it is open, Escape or a click outside closes it.
    useEffect(() => {
        if (!open) return undefined;
        function onKey(event) {
            if (event.key !== "Escape") return;
            setOpen(false);
            button.current?.focus();
        }
        function onPointer(event) {
            if (!box.current?.contains(event.target)) setOpen(false);
        }
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    function handleLogOut() {
        dispatch(logOutUser());
        navigate("/", { replace: true });
    }

    return (
        <div ref={box} className={styles.account}>
            <button
                ref={button}
                type="button"
                className={styles.avatar}
                aria-label={user ? `Account menu for ${user.name}` : "Account menu"}
                aria-expanded={open}
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
            >
                {initials}
            </button>
            {open && (
                <div id={menuId} className={styles.menu}>
                    <p className={styles.menuName}>{user?.name ?? "Guest"}</p>
                    <p className={styles.menuMeta}>{user?.email ?? "Not signed in"}</p>
                    {user
                        ? <button type="button" className={styles.menuItem} onClick={handleLogOut}>Log out</button>
                        : <Link to="/login" className={styles.menuItem}>Log in</Link>}
                </div>
            )}
        </div>
    );
}

// ------------------------------------------------------------------ score

function ScorePanel({ matchScore, balls }) {
    const { score, partnership, batters, bowler } = matchScore;
    const latest = balls[0];
    // The over in progress: every ball with the same innings and over as the latest one.
    // When a new innings is about to start, the latest ball belongs to the old one, so it is empty.
    const current = latest?.innings === matchScore.innings && latest.cycle === matchScore.cycle;
    const over = current ? balls.filter((b) => b.innings === latest.innings && b.over === latest.over).reverse() : [];
    const overRuns = over.reduce((sum, ball) => sum + ball.runs.total, 0);
    const legalLeft = Math.max(0, 6 - over.filter((ball) => ball.delivery === "legal").length);
    const projected = Math.round(score.runRate * 20);
    // Six balls make a neat 3 × 2 grid. With wides and no-balls the grid gets wider.
    const slots = over.length + legalLeft;
    const grid = { "--half": Math.max(3, Math.ceil(slots / 2)), "--row": slots <= 8 ? slots : Math.ceil(slots / 2) };

    return (
        <section id="live" tabIndex={-1} aria-label="Score" className={cx("panel", "score")} data-show="live">
            <div className={styles.scoreMain}>
                <p className={cx("label", "cyan")}>Score telemetry</p>
                <p className={styles.runs}>
                    {score.runs}/{score.wickets} <span className={styles.overs}>{score.overs} ov</span>
                </p>
                <dl className={styles.rates}>
                    <div><dt><abbr title="Current run rate">CRR</abbr></dt><dd>{score.runRate.toFixed(2)}</dd></div>
                    {score.target
                        ? <div><dt><abbr title="Required run rate">REQ</abbr></dt><dd>{score.requiredRunRate.toFixed(2)}</dd></div>
                        : <div><dt><abbr title="Projected score at this run rate">PROJ</abbr></dt><dd>{projected}</dd></div>}
                    <div><dt><abbr title="Partnership: runs (balls)">P&apos;SHIP</abbr></dt><dd>{partnership.runs}({partnership.balls})</dd></div>
                </dl>
            </div>

            <div className={styles.players}>
                {batters.map((batter) => (
                    <p key={batter.id} className={cx("player", batter.onStrike && "striker")}>
                        <span className={styles.playerName}>
                            {batter.name}
                            {batter.onStrike && <><span aria-hidden="true"> *</span><span className={styles.srOnly}> (on strike)</span></>}
                        </span>
                        <span className={styles.figures}>{batter.runs} ({batter.balls}) · SR {strikeRate(batter)}</span>
                    </p>
                ))}
                {bowler && (
                    <p className={cx("player", "bowler")}>
                        <span className={styles.playerName}>{bowler.name}<span className={styles.srOnly}> (bowling)</span></span>
                        <span className={styles.figures}>{bowler.wickets}/{bowler.runs} ({oversOf(bowler.legalBalls)})</span>
                    </p>
                )}
            </div>

            <div className={styles.over}>
                <p className={styles.overHead}>
                    <span>Over {current ? latest.over : 1}</span>
                    <strong className={styles.green}>{plural(overRuns, "run")}</strong>
                </p>
                <ol className={styles.overBalls} style={grid} aria-label="Balls in this over">
                    {over.map((ball) => (
                        <li key={ball.seq} className={cx("ball", ballTone(ball))}>{ball.label}</li>
                    ))}
                    {Array.from({ length: legalLeft }, (_, i) => (
                        <li key={`next-${i}`} aria-hidden="true" className={cx("ball", i === 0 ? "ballNext" : "ballEmpty")}>·</li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

// ------------------------------------------------------------------ commentary

const FIRST_BALLS = 6;

function CommentaryPanel({ balls }) {
    const [shown, setShown] = useState(FIRST_BALLS);
    const latest = balls[0];

    return (
        <section aria-labelledby="commentary-title" className={styles.panel} data-show="live">
            <div className={styles.panelHead}>
                <h2 id="commentary-title" className={styles.panelTitle}>
                    <span className={styles.cyan}><Icon name="mic" /></span> Live commentary
                </h2>
                {latest && (
                    <p className={styles.panelMeta}>
                        Over {latest.over}
                        <span className={styles.panelDetail}> · {whoToWhom(latest)}</span>
                    </p>
                )}
            </div>

            {balls.length === 0 ? (
                <p className={styles.empty}>The first ball is on its way.</p>
            ) : (
                <ol className={styles.feed}>
                    {balls.slice(0, shown).map((ball, index) => (
                        <li
                            key={ball.seq}
                            className={cx("feedRow", (index === 0 || ball.boundary) && "feedBright", ball.wicket && "feedWicket")}
                        >
                            <span className={styles.feedAt}>{ball.over - 1}.{ball.ball}</span>
                            <span aria-hidden="true" className={cx("ball", "feedBall", ballTone(ball))}>{ball.label}</span>
                            <p className={styles.feedText}>
                                {ball.commentary ? (
                                    <>
                                        <span className={styles.srOnly}>{headline(ball)}</span>
                                        {ball.commentary.text}
                                    </>
                                ) : (
                                    <>
                                        <strong>{headline(ball)}</strong> {ball.wicket?.howOut}
                                    </>
                                )}
                                {ball.overSummary?.complete && (
                                    <span className={styles.overEnd}>
                                        {" "}End of over {ball.overSummary.over} · {plural(ball.overSummary.runs, "run")}
                                    </span>
                                )}
                            </p>
                        </li>
                    ))}
                </ol>
            )}

            {shown < balls.length && (
                <button type="button" className={styles.more} onClick={() => setShown((n) => n + 12)}>
                    Show older balls
                </button>
            )}
        </section>
    );
}

// Signing in brings the fan back to this match.
function SignInLink({ className, children }) {
    const location = useLocation();
    return <Link to="/login" state={{ from: location }} className={styles[className]}>{children}</Link>;
}

// ------------------------------------------------------------------ fan room

const CHAT_MAX_LENGTH = 300; // the same as in the ChatMessage model

function FanRoom({ matchId, user, fansCount, connection }) {
    const dispatch = useDispatch();
    const chat = useSelector((state) => selectChat(state, matchId));
    const log = useRef(null);

    // The box is upside down (column-reverse), so scrollTop 0 is the newest message.
    // Once there, it stays there while the new message is added.
    const showNewest = () => log.current?.scrollTo({ top: 0 });

    // Load the messages when the socket is live, and again after every lost connection. New
    // messages already arrive over the socket by then, so none is missed in between.
    useEffect(() => {
        if (connection === "live") dispatch(fetchChat(matchId));
    }, [dispatch, matchId, connection]);

    return (
        <section id="chat" tabIndex={-1} aria-labelledby="chat-title" className={cx("panel", "room")} data-show="chat">
            <div className={styles.panelHead}>
                <h2 id="chat-title" className={styles.panelTitle}>Fan room</h2>
                {fansCount != null && <p className={cx("panelMeta", "green")}>{fansCount} online</p>}
            </div>

            {/* In the CSS this box is turned upside down (column-reverse), so it opens at the newest
                message and stays there, but does not jump while a fan reads older ones. */}
            <div ref={log} className={styles.messages} role="log" aria-label="Messages" tabIndex={0}>
                <ChatMessages chat={chat} userId={user?._id ?? user?.id} onRetry={() => dispatch(fetchChat(matchId))} />
            </div>

            {/* Everybody can read the chat. Only fans with an account can write. */}
            {user
                ? <ChatForm matchId={matchId} onSend={showNewest} />
                : <p className={styles.send}><SignInLink className="chatSignIn">Sign in to chat</SignInLink></p>}
        </section>
    );
}

function ChatMessages({ chat, userId, onRetry }) {
    if (chat?.messages.length) {
        return (
            <ul className={styles.messageList}>
                {chat.messages.map((message) => (
                    <li key={message._id}>
                        <span className={cx("sender", message.userId === userId ? "green" : "cyan")}>{message.name}:</span>{" "}
                        {message.removed
                            ? <span className={styles.removed}>This message was deleted.</span>
                            : message.text}
                    </li>
                ))}
            </ul>
        );
    }
    if (chat?.status === "ready") return <p className={styles.chatNote}>No messages yet. Say hello!</p>;
    if (chat?.status === "failed") {
        return (
            <p className={styles.chatNote}>
                Could not load the chat. <button type="button" className={styles.chatRetry} onClick={onRetry}>Try again</button>
            </p>
        );
    }
    return <p className={styles.chatNote}>Loading messages…</p>;
}

function ChatForm({ matchId, onSend }) {
    const dispatch = useDispatch();
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [problem, setProblem] = useState(null);
    const input = useRef(null);

    async function send(event) {
        event.preventDefault();
        if (sending || !text.trim()) return;
        setSending(true);
        setProblem(null);
        onSend(); // the fan sees his message come in, even if he had scrolled up to older ones
        try {
            await dispatch(sendChatMessage({ matchId, text })).unwrap();
            setText("");
            onSend();
        } catch (problem) {
            // The thunk rejects with a sentence (a string); anything else is an Error.
            // The text stays in the box, so the fan can change it or send it again.
            setProblem(typeof problem === "string" ? problem : problem?.message ?? "Message not sent.");
        }
        setSending(false);
        input.current?.focus(); // after a click on the button too, so a phone keeps its keyboard open
    }

    return (
        <form className={styles.send} onSubmit={send}>
            <p role="alert" className={styles.chatProblem}>{problem}</p>
            <input
                ref={input}
                className={styles.input}
                type="text"
                aria-label="Message the fan room"
                placeholder="Message fan room..."
                autoComplete="off"
                enterKeyHint="send"
                maxLength={CHAT_MAX_LENGTH}
                value={text}
                readOnly={sending}
                onChange={(event) => {
                    setText(event.target.value);
                    setProblem(null);
                }}
            />
            <button type="submit" className={styles.sendButton} aria-label="Send" disabled={sending}><Icon name="send" size={18} /></button>
        </form>
    );
}
