import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./Landing.module.css";

const DESK = "/match/demo";
const SIGNUP = "/signup";
const LOGIN = "/login";

// ------------------------------------------------------------------ sample data
// Example values from the design. Replace them with real data from the API later.

const MATCH = {
    teams: "ENG vs SA",
    title: "ENG vs SA · 3rd ODI",
    venue: "Lord's, London · 1st Innings",
    score: "242/6",
    overs: "41.3 OV",
    players: "Joe Root * 88 (79) · Rabada 3/44",
    online: 312,
    nextOver: 43,
    lastBalls: ["1", "4", "0"],
};

const STATS = [
    { value: "1,284", label: "Active Fans" },
    { value: "0.2s", label: "Ball Sync", tone: "cyan" },
    { value: "312", label: "In Fan Room", tone: "gold" },
];

const PREVIEW_BRACKETS = [
    { label: "0–5 Runs", share: "24%", points: "+3 pts" },
    { label: "6–10 Runs", share: "52%", points: "+10 pts", chosen: true },
    { label: "11+ Runs", share: "24%", points: "+3 pts" },
];

const UPCOMING = [
    {
        badge: "Starts in 2h 15m",
        badgeTone: "gold",
        queued: 840,
        title: "IND vs AUS · 2nd T20I",
        venue: "MCG, Melbourne · Club Pool Open",
        note: "Early Over 1 brackets unlocked",
        noteTone: "cyan",
        action: "Set Reminder",
    },
    {
        badge: "Tomorrow · 14:30 UTC",
        badgeTone: "dim",
        queued: 415,
        title: "PAK vs NZ · 1st ODI",
        venue: "National Stadium, Karachi",
        note: "3-Bracket Pool & AI Co-Pilot ready",
        noteTone: "dim",
        action: "Pre-Register",
    },
];

const LEADERBOARD = [
    { rank: 1, name: "Aarav M.", accuracy: "78%", points: "1,420" },
    { rank: 2, name: "Priya S.", accuracy: "74%", points: "1,355" },
    { rank: 3, name: "Liam K.", accuracy: "71%", points: "1,290" },
    { rank: 4, name: "You (Preview)", accuracy: "68%", points: "1,190", you: true },
    { rank: 5, name: "Zara N.", accuracy: "66%", points: "1,145" },
];

// ------------------------------------------------------------------ page text

const NAV = [
    { label: "Live Desk", to: DESK },
    { label: "Predictions", href: "#features" },
    { label: "Leaderboard", href: "#leaderboard" },
    { label: "AI Co-Pilot", href: "#ai-copilot" },
];

const FEATURES = [
    { icon: "analytics", tone: "cyan", title: "Live Telemetry", text: "Crease stats, run rates and ball-by-ball commentary synced in real time." },
    { icon: "bolt", tone: "gold", title: "3-Bracket Calls", text: "Pick 0–5, 6–10 or 11+ runs before each over locks, and collect points for good calls." },
    { icon: "forum", tone: "emerald", title: "Fan Room Chat", text: "Talk live with other Club Pool predictors during every delivery." },
    { icon: "robot", tone: "gold", title: "AI Analyst Popup", text: "Click Ask Krikbuzz AI anytime for quick answers from the live match data." },
];

const STEPS = [
    { tone: "cyan", title: "Pick Your Bracket", text: "Lock 0–5, 6–10 or 11+ before the over starts." },
    { tone: "gold", title: "Watch Live Commentary", text: "Follow every ball and chat with other fans." },
    { tone: "emerald", title: "Climb the Pool", text: "Earn up to 10 points an over and top the leaderboard." },
];

const SCORING = [
    { rule: "The right bracket", points: "+10 PTS", tone: "emerald" },
    { rule: "The bracket next to it", points: "+3 PTS", tone: "gold" },
    { rule: "Two brackets away", points: "0 PTS", tone: "dim" },
];

const AI_POINTS = [
    "Answers only from the data of this match",
    "Says so when the data does not have the answer",
    "Works on desktop and on the mobile tabbed desk",
];

const FAQS = [
    { question: "When do over predictions lock?", answer: "Each prediction locks when the first ball of that over is bowled. You get one pick per over." },
    { question: "Is the Club Pool free to join?", answer: "Yes. Create a free fan account to save your matchday points, climb the pool leaderboard, and chat live." },
    { question: "How are the points scored?", answer: "You get 10 points for the right bracket and 3 points for the bracket next to it. Your total updates after every over." },
    { question: "Can I play on mobile during the match?", answer: "Yes. The mobile desk has quick Live, Predict, Board and Chat tabs, built for one-handed play." },
];

// ------------------------------------------------------------------ small helpers

// cx("button", isGold && "gold") -> the class names of the CSS module, joined
const cx = (...names) => names.filter(Boolean).map((name) => styles[name]).join(" ");

const ICONS = {
    analytics: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 16v-3M12 16V8M16 16v-5" /></>,
    bolt: <path d="M13 3 5 13.5h6L10 21l9-11h-6.5z" />,
    forum: <path d="M4 5h11v8H8l-4 3.5zM18 9h2v11l-3.5-3H9v-1.5" />,
    robot: <><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M12 8V4.5M9 12.5v1M15 12.5v1M9.5 16.5h5M2.5 12.5v3M21.5 12.5v3" /></>,
    check: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="M6 6l12 12M18 6 6 18" />,
};

// Icons are only decoration here, so screen readers skip them.
function Icon({ name, size = 22, tone }) {
    return (
        <svg
            className={cx("icon", tone)}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {ICONS[name]}
        </svg>
    );
}

function SectionTitle({ label, tone = "cyan", children }) {
    return (
        <div>
            <p className={cx("label", tone)}>{label}</p>
            <h2 className={styles.sectionTitle}>{children}</h2>
        </div>
    );
}

// ------------------------------------------------------------------ page

export default function Landing() {
    useEffect(() => {
        document.title = "Krikbuzz Live | Every ball. Every call. Live at the desk.";
    }, []);

    return (
        <div className={styles.page}>
            <Header />
            <main>
                <Hero />
                <Features />
                <Steps />
                <Matches />
                <Standings />
                <AiCoPilot />
                <Faq />
                <FinalCall />
            </main>
            <Footer />
        </div>
    );
}

function Header() {
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = () => setMenuOpen(false);

    // Escape closes the phone menu.
    useEffect(() => {
        if (!menuOpen) return undefined;
        const onKeyDown = (event) => {
            if (event.key === "Escape") setMenuOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [menuOpen]);

    return (
        <header className={styles.header}>
            <Link to="/" className={styles.brand} aria-label="Krikbuzz Live, home">
                <span className={styles.logo} aria-hidden="true">KL</span>
                <span className={styles.brandName}>Krikbuzz Live</span>
            </Link>

            <Link to={DESK} className={styles.ticker}>
                <span className={styles.live}>Live</span>
                <span>{MATCH.teams} · {MATCH.score} <span className={styles.gold}>{MATCH.overs}</span></span>
            </Link>

            {/* A row of links on a wide screen, a menu under the header on a small one. */}
            <nav id="main-menu" className={cx("nav", menuOpen && "navOpen")} aria-label="Main">
                {NAV.map(({ label, to, href }) => (
                    to
                        ? <Link key={label} to={to} className={styles.navLink} onClick={closeMenu}>{label}</Link>
                        : <a key={label} href={href} className={styles.navLink} onClick={closeMenu}>{label}</a>
                ))}
                <Link to={LOGIN} className={cx("navLink", "menuOnly")} onClick={closeMenu}>Sign In</Link>
            </nav>

            <div className={styles.headerActions}>
                <Link to={LOGIN} className={cx("button", "small", "outline", "signIn")}>Sign In</Link>
                <Link to={SIGNUP} className={cx("button", "small", "cyanButton")}>Join Desk</Link>
                <button
                    type="button"
                    className={styles.menuButton}
                    aria-label={menuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={menuOpen}
                    aria-controls="main-menu"
                    onClick={() => setMenuOpen((open) => !open)}
                >
                    <Icon name={menuOpen ? "close" : "menu"} />
                </button>
            </div>
        </header>
    );
}

function Hero() {
    return (
        <section className={cx("section", "hero")}>
            <div className={styles.heroCopy}>
                <p className={styles.tag}>
                    <Icon name="analytics" size={15} /> Broadcast Telemetry Desk · Club Pool
                </p>
                <h1 className={styles.heroTitle}>
                    <span>Every Ball.</span> <span>Every Call.</span> <span className={styles.titleLine}>Live at the Desk.</span>
                </h1>
                <p className={styles.lead}>
                    Track real-time match telemetry and ball-by-ball commentary, lock your 3-bracket prediction
                    before the over starts, and debate strategy with other fans and Krikbuzz AI.
                </p>
                <div className={styles.actions}>
                    <Link to={DESK} className={cx("button", "cyanButton")}>Enter Live Desk</Link>
                    <Link to={SIGNUP} className={cx("button", "outline")}>Create Fan Account</Link>
                </div>
                <dl className={styles.stats}>
                    {STATS.map(({ value, label, tone }) => (
                        <div key={label} className={styles.stat}>
                            <dt>{label}</dt>
                            <dd className={cx(tone)}>{value}</dd>
                        </div>
                    ))}
                </dl>
            </div>

            <DeskPreview />
        </section>
    );
}

// The card on the right of the hero: a small picture of the real dashboard.
function DeskPreview() {
    return (
        <div className={cx("card", "preview")}>
            <div className={styles.cardHead}>
                <p className={styles.previewTitle}><span className={styles.live}>Live</span> {MATCH.title}</p>
                <span className={cx("note", "emerald")}>{MATCH.online} Online</span>
            </div>

            <div className={cx("panel", "previewScore")}>
                <div>
                    <p className={cx("label", "cyan")}>Score Telemetry</p>
                    <p className={styles.score}>{MATCH.score} <span className={styles.overs}>{MATCH.overs}</span></p>
                    <p className={styles.note}>{MATCH.players}</p>
                </div>
                <ul className={styles.balls} aria-label="This over">
                    {MATCH.lastBalls.map((ball, i) => (
                        <li key={i} className={cx("ball", ball === "4" && "ballFour")}>{ball}</li>
                    ))}
                    <li className={cx("ball", "ballNext")} aria-hidden="true">•</li>
                </ul>
            </div>

            <div>
                <div className={styles.consoleHead}>
                    <p className={cx("label", "gold")}>Over {MATCH.nextOver} Prediction Console</p>
                    <span className={styles.note}>Locks soon</span>
                </div>
                <ul className={styles.brackets}>
                    {PREVIEW_BRACKETS.map(({ label, share, points, chosen }) => (
                        <li key={label} className={cx("panel", "bracket", chosen && "bracketChosen")}>
                            <strong>{label}</strong>
                            <span>{share}</span>
                            <span className={styles.points}>{points}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <div className={styles.previewChat}>
                <p><span className={styles.chatName}>Aarav #1:</span> Root is pacing this well, 6–10 runs!</p>
                <span className={styles.askTag}>Ask Krikbuzz AI</span>
            </div>
        </div>
    );
}

function Features() {
    return (
        <section id="features" className={styles.section} aria-label="Features">
            <div className={styles.features}>
                {FEATURES.map(({ icon, tone, title, text }) => (
                    <article key={title} className={cx("card", "feature")}>
                        <Icon name={icon} tone={tone} />
                        <h2 className={styles.cardTitle}>{title}</h2>
                        <p className={styles.text}>{text}</p>
                    </article>
                ))}
            </div>
        </section>
    );
}

function Steps() {
    return (
        <section id="how-it-works" className={styles.section} aria-label="How it works">
            <div className={cx("card", "strip")}>
                <ol className={styles.steps}>
                    {STEPS.map(({ tone, title, text }, i) => (
                        <li key={title} className={styles.step}>
                            <span className={cx("stepNumber", tone)} aria-hidden="true">0{i + 1}</span>
                            <div>
                                <h3 className={styles.stepTitle}>{title}</h3>
                                <p className={styles.text}>{text}</p>
                            </div>
                        </li>
                    ))}
                </ol>
                <Link to={SIGNUP} className={cx("button", "goldButton")}>Start Playing</Link>
            </div>
        </section>
    );
}

function Matches() {
    return (
        <section id="matches" className={styles.section}>
            <div className={styles.sectionHead}>
                <SectionTitle label="Broadcast Schedule">Active &amp; Upcoming Matchdesks</SectionTitle>
                <Link to={DESK} className={styles.textLink}>Open Live Desk →</Link>
            </div>

            <div className={styles.matches}>
                <article className={cx("card", "match", "matchLive")}>
                    <div className={styles.matchHead}>
                        <span className={styles.live}>Live · Over 42</span>
                        <span className={cx("note", "emerald")}>{MATCH.online} in room</span>
                    </div>
                    <div>
                        <h3 className={styles.matchTitle}>{MATCH.title}</h3>
                        <p className={styles.note}>{MATCH.venue}</p>
                        <p className={styles.matchScore}>{MATCH.score} <span className={styles.overs}>{MATCH.overs}</span></p>
                    </div>
                    <Link to={DESK} className={cx("button", "cyanButton", "wide")}>Join Live Pool</Link>
                </article>

                {UPCOMING.map((match) => (
                    <article key={match.title} className={cx("card", "match")}>
                        <div className={styles.matchHead}>
                            <span className={cx("badge", match.badgeTone)}>{match.badge}</span>
                            <span className={styles.note}>{match.queued} queued</span>
                        </div>
                        <div>
                            <h3 className={styles.matchTitle}>{match.title}</h3>
                            <p className={styles.note}>{match.venue}</p>
                            <p className={cx("note", "matchNote", match.noteTone)}>{match.note}</p>
                        </div>
                        <Link to={SIGNUP} className={cx("button", "outline", "wide")} aria-label={`${match.action}: ${match.title}`}>
                            {match.action}
                        </Link>
                    </article>
                ))}
            </div>
        </section>
    );
}

function Standings() {
    return (
        <section id="leaderboard" className={cx("section", "standings")}>
            <div className={cx("card", "board")}>
                <div className={styles.cardHead}>
                    <SectionTitle label="Club Pool Standings" tone="gold">Live Matchday Leaderboard</SectionTitle>
                    <span className={cx("badge", "emerald")}>Updated Over 41</span>
                </div>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col">Rank</th>
                            <th scope="col">Predictor</th>
                            <th scope="col" className={styles.right}>Accuracy</th>
                            <th scope="col" className={styles.right}>Points</th>
                        </tr>
                    </thead>
                    <tbody>
                        {LEADERBOARD.map(({ rank, name, accuracy, points, you }) => (
                            <tr key={rank} className={cx(rank === 1 && "first", you && "you")}>
                                <td className={styles.rank}>#{rank}</td>
                                <td className={styles.name}>{name}</td>
                                <td className={styles.right}>{accuracy}</td>
                                <td className={cx("right", "total")}>{points}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className={cx("card", "rules")}>
                <SectionTitle label="Transparent Rules">3-Bracket Scoring Matrix</SectionTitle>
                <p className={styles.text}>
                    Every over has three run brackets: 0–5, 6–10 and 11+. Pick one before the first ball of the over.
                </p>
                <dl className={styles.scoring}>
                    {SCORING.map(({ rule, points, tone }) => (
                        <div key={rule} className={cx("panel", "scoringRow")}>
                            <dt>{rule}</dt>
                            <dd className={cx(tone)}>{points}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}

function AiCoPilot() {
    return (
        <section id="ai-copilot" className={styles.section}>
            <div className={cx("card", "ai")}>
                <div className={styles.terminal}>
                    <div className={styles.cardHead}>
                        <p className={styles.terminalTitle}><Icon name="robot" size={18} tone="gold" /> Ask Krikbuzz AI</p>
                        <span className={cx("note", "emerald")}>Synced to ball 41.3</span>
                    </div>
                    <p className={cx("bubble", "question")}>How is Rabada bowling today?</p>
                    <div className={cx("bubble", "answer")}>
                        <strong className={cx("label", "gold")}>Krikbuzz AI</strong>
                        <p>Rabada has <b>3 wickets for 44 runs</b> in this innings. England are <b>242/6</b> after 41.3 overs.</p>
                    </div>
                </div>

                <div className={styles.aiCopy}>
                    <p className={cx("label", "gold")}>On-Demand Match Analyst</p>
                    <h2 className={styles.bigTitle}>Instant Context Without Leaving the Desk.</h2>
                    <p className={styles.lead}>
                        Open the Krikbuzz AI popup anytime during an innings to ask about the score, the players and the
                        overs so far, without leaving the live desk.
                    </p>
                    <ul className={styles.checks}>
                        {AI_POINTS.map((point) => (
                            <li key={point}><Icon name="check" size={18} tone="cyan" /> {point}</li>
                        ))}
                    </ul>
                    <Link to={DESK} className={cx("button", "goldButton")}>Try AI Co-Pilot in Desk</Link>
                </div>
            </div>
        </section>
    );
}

function Faq() {
    return (
        <section className={styles.section}>
            <div className={styles.sectionHead}>
                <SectionTitle label="Quick Answers">Frequently Asked Questions</SectionTitle>
            </div>
            <div className={styles.faqs}>
                {FAQS.map(({ question, answer }) => (
                    <article key={question} className={styles.card}>
                        <h3 className={styles.cardTitle}>{question}</h3>
                        <p className={styles.text}>{answer}</p>
                    </article>
                ))}
            </div>
        </section>
    );
}

function FinalCall() {
    return (
        <section className={styles.section}>
            <div className={styles.finalCall}>
                <div>
                    <p className={cx("label", "cyan")}>Over {MATCH.nextOver} Locks Soon</p>
                    <h2 className={styles.bigTitle}>Ready to Call the Next Over?</h2>
                    <p className={styles.lead}>Jump straight into the {MATCH.teams} live desk or create your free fan account.</p>
                </div>
                <div className={styles.actions}>
                    <Link to={DESK} className={cx("button", "cyanButton")}>Enter Live Desk</Link>
                    <Link to={SIGNUP} className={cx("button", "outline")}>Sign Up Free</Link>
                </div>
            </div>
        </section>
    );
}

function Footer() {
    return (
        <footer className={styles.footer}>
            <div className={styles.footerInner}>
                <p className={styles.footerBrand}>
                    <span className={cx("logo", "logoSmall")} aria-hidden="true">KL</span>
                    <strong>Krikbuzz Live</strong> · Broadcast Telemetry Desk
                </p>
                <nav className={styles.footerNav} aria-label="Footer">
                    <Link to={DESK}>Live Desk</Link>
                    <Link to={LOGIN}>Sign In</Link>
                    <Link to={SIGNUP}>Create Account</Link>
                </nav>
                <p>© 2026 Krikbuzz Live · Club Pool</p>
            </div>
        </footer>
    );
}