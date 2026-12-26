import { Link } from "react-router-dom";
import Logo from "@/components/Logo.jsx";
import AccountMenu from "../AccountMenu/AccountMenu.jsx";
import Icon from "../shared/Icon.jsx";
import styles, { cx } from "../shared/styles.js";

// Phone: Live, Predict (with the leaderboard), Chat, Ask. Wide screen: Live, Predict, Board, Chat.
const SECTIONS = [
    { id: "live", label: "Live" },
    { id: "predict", label: "Predict" },
    { id: "board", label: "Board", only: "navWide" },
    { id: "chat", label: "Chat" },
    { id: "ask", label: "Ask", only: "navPhone" },
];

// The left rail on a wide screen, the bottom tab bar on a phone.
export default function Rail({ section, onNavigate, rank, user }) {
    return (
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
                        onClick={() => onNavigate(id)}
                    >
                        <Icon name={id} />
                        <span className={styles.navLabel}>{label}</span>
                    </button>
                ))}
            </nav>
            <div className={styles.railFoot}>
                {rank && <span className={styles.railRank} title="Your rank">#{rank}</span>}
                <AccountMenu user={user} />
            </div>
        </div>
    );
}
