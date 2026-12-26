import { Link } from "react-router-dom";
import { cx } from "../shared/cx.js";
import page from "@/pages/Dashboard/Dashboard.module.css";
import styles from "./MatchStatus.module.css";

export function Loading() {
    return (
        <main className={cx(page.page, styles.notFound)} aria-busy="true">
            <p role="status">Loading the match…</p>
        </main>
    );
}

export function LoadFailed({ onRetry }) {
    return (
        <main className={cx(page.page, styles.notFound)}>
            <h1 className={styles.notFoundTitle}>We could not load the match</h1>
            <p role="alert">Check your internet connection and try again.</p>
            <button type="button" className={styles.primaryButton} onClick={onRetry}>Try again</button>
        </main>
    );
}

export function MatchNotFound() {
    return (
        <main className={cx(page.page, styles.notFound)}>
            <h1 className={styles.notFoundTitle}>Match not found</h1>
            <p>There is no match with this link. The demo match is always live.</p>
            <Link to="/match/demo" className={styles.primaryButton}>Open the demo match</Link>
        </main>
    );
}
